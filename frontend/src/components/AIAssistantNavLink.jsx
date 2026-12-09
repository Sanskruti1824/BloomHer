import { MessageCircle } from 'lucide-react';
import { Link } from 'react-router-dom';

export default function AIAssistantNavLink() {
  return <Link className="ai-assistant-nav-link" to="/ai-assistant"><MessageCircle size={17} aria-hidden="true"/><span>AI Assistant</span></Link>;
}
