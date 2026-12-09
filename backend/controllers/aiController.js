import mongoose from 'mongoose';
import { AIConversation } from '../models/AIConversation.js';
import { AIChatMessage } from '../models/AIChatMessage.js';
import { buildPersonalizedHealthContext, aiConfigurationStatus, checkAIModelAvailability, classifyAIProviderError, configuredAIModel, createAssistantResponse, isAIProviderAvailable, trimConversationMessages } from '../services/aiAssistant.js';

const MAX_USER_MESSAGE = 2000;
const MAX_MESSAGES_PER_CONVERSATION = 50;
const MAX_CONVERSATIONS_PER_USER = 50;
const ID_PATTERN = /^[a-f\d]{24}$/i;

function messageView(message) {
  return { id: message.id ?? message._id.toString(), role: message.role, content: message.content, createdAt: message.createdAt };
}

function conversationView(conversation) {
  return { id: conversation.id ?? conversation._id.toString(), title: conversation.title, createdAt: conversation.createdAt, updatedAt: conversation.updatedAt, lastMessageAt: conversation.lastMessageAt };
}

function sendNotFound(response) {
  return response.status(404).json({ success: false, error: { message: 'Conversation not found.' } });
}

export function getAIStatus(_request, response) {
  return response.status(200).json({ success: true, data: aiConfigurationStatus() });
}

export async function checkAIModel(_request, response) {
  if (!aiConfigurationStatus().configured) {
    return response.status(503).json({ success: false, error: { code: 'AI_NOT_CONFIGURED', message: aiConfigurationStatus().message } });
  }
  try {
    const model = await checkAIModelAvailability();
    return response.status(200).json({ success: true, data: { configured: true, available: true, model: model?.id || configuredAIModel(), message: 'The configured model is available to this backend project.' } });
  } catch (error) {
    const failure = classifyAIProviderError(error);
    return response.status(failure.status).json({ success: false, data: { configured: true, available: false, model: configuredAIModel() }, error: { code: failure.code, message: failure.message } });
  }
}

export async function listConversations(request, response) {
  const conversations = await AIConversation.find({ user: request.user._id }).sort({ lastMessageAt: -1 }).limit(MAX_CONVERSATIONS_PER_USER);
  return response.status(200).json({ success: true, data: { conversations: conversations.map(conversationView) } });
}

export async function getConversation(request, response) {
  if (!ID_PATTERN.test(request.params.id) || !mongoose.isValidObjectId(request.params.id)) {
    return response.status(400).json({ success: false, error: { message: 'Conversation ID is invalid.' } });
  }
  const conversation = await AIConversation.findOne({ _id: request.params.id, user: request.user._id });
  if (!conversation) return sendNotFound(response);
  const messages = await AIChatMessage.find({ conversation: conversation._id, user: request.user._id }).sort({ createdAt: 1 }).limit(MAX_MESSAGES_PER_CONVERSATION);
  return response.status(200).json({ success: true, data: { conversation: conversationView(conversation), messages: messages.map(messageView) } });
}

export async function sendChatMessage(request, response) {
  if (!isAIProviderAvailable()) {
    return response.status(503).json({ success: false, error: { code: 'AI_NOT_CONFIGURED', message: aiConfigurationStatus().message } });
  }
  const userId = request.user._id;
  let conversation = null;
  let isNewConversation = !request.body.conversationId;
  if (!isNewConversation) {
    conversation = await AIConversation.findOne({ _id: request.body.conversationId, user: userId });
    if (!conversation) return sendNotFound(response);
    const messageCount = await AIChatMessage.countDocuments({ user: userId, conversation: conversation._id });
    if (messageCount + 2 > MAX_MESSAGES_PER_CONVERSATION) {
      return response.status(409).json({ success: false, error: { message: 'This conversation has reached its length limit. Start a new conversation to continue.' } });
    }
  } else if (await AIConversation.countDocuments({ user: userId }) >= MAX_CONVERSATIONS_PER_USER) {
    return response.status(409).json({ success: false, error: { message: 'Your chat history has reached its limit. Delete an older conversation to start another.' } });
  }

  const prior = conversation
    ? await AIChatMessage.find({ user: userId, conversation: conversation._id }).sort({ createdAt: -1 }).limit(20).lean()
    : [];
  const messages = trimConversationMessages([
    ...prior.reverse().map(({ role, content }) => ({ role, content })),
    { role: 'user', content: request.body.message.trim() },
  ]);
  const healthContext = request.body.personalizedContext
    ? await buildPersonalizedHealthContext(userId)
    : null;

  let providerResponse;
  try {
    providerResponse = await createAssistantResponse({ messages, healthContext });
  } catch (error) {
    const failure = classifyAIProviderError(error);
    return response.status(failure.status).json({ success: false, error: { code: failure.code, message: `${failure.message} Your message was not saved.` } });
  }
  const reply = typeof providerResponse?.output_text === 'string' ? providerResponse.output_text.trim().slice(0, 5000) : '';
  if (!reply) return response.status(502).json({ success: false, error: { message: 'BloomHer AI returned an empty reply. Your message was not saved; please try again.' } });

  let createdConversation = false;
  if (isNewConversation) {
    const title = request.body.message.trim().replace(/\s+/g, ' ').slice(0, 72) || 'New conversation';
    conversation = await AIConversation.create({ user: userId, title, lastMessageAt: new Date() });
    createdConversation = true;
  }
  let savedUserMessage;
  try {
    savedUserMessage = await AIChatMessage.create({ user: userId, conversation: conversation._id, role: 'user', content: request.body.message.trim() });
    const savedAssistantMessage = await AIChatMessage.create({ user: userId, conversation: conversation._id, role: 'assistant', content: reply });
    conversation.lastMessageAt = savedAssistantMessage.createdAt;
    await conversation.save();
    return response.status(200).json({ success: true, data: {
      conversation: conversationView(conversation),
      messages: [messageView(savedUserMessage), messageView(savedAssistantMessage)],
      personalizedContextUsed: Boolean(healthContext),
    } });
  } catch (error) {
    if (savedUserMessage) await AIChatMessage.deleteOne({ _id: savedUserMessage._id, user: userId });
    if (createdConversation) await AIConversation.deleteOne({ _id: conversation._id, user: userId });
    throw error;
  }
}

export async function deleteConversation(request, response) {
  if (!ID_PATTERN.test(request.params.id) || !mongoose.isValidObjectId(request.params.id)) {
    return response.status(400).json({ success: false, error: { message: 'Conversation ID is invalid.' } });
  }
  const conversation = await AIConversation.findOne({ _id: request.params.id, user: request.user._id });
  if (!conversation) return sendNotFound(response);
  await AIChatMessage.deleteMany({ conversation: conversation._id, user: request.user._id });
  await AIConversation.deleteOne({ _id: conversation._id, user: request.user._id });
  return response.status(200).json({ success: true, data: { id: conversation.id } });
}

export const chatLimits = { MAX_USER_MESSAGE, MAX_MESSAGES_PER_CONVERSATION, MAX_CONVERSATIONS_PER_USER };
