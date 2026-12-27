import { Link } from 'react-router-dom';
import { ArrowLeft, LayoutDashboard } from 'lucide-react';
import Logo from '../components/Logo.jsx';
import { MagneticButton } from '../components/ui.jsx';

export default function NotFoundPage() {
  return (
    <main className="notfound-page">
      <div className="notfound-glow" aria-hidden="true" />
      <Logo size={44} asLink={false} />
      <span className="notfound-code">404</span>
      <h1>This page drifted above the cloud.</h1>
      <p>The address does not match any CloudWise page. Go back to the landing page or open your dashboard.</p>
      <div className="notfound-actions">
        <Link to="/" className="btn btn-secondary"><ArrowLeft size={16} aria-hidden="true" /><span>Back to landing</span></Link>
        <MagneticButton to="/dashboard" icon={LayoutDashboard}>Open dashboard</MagneticButton>
      </div>
    </main>
  );
}
