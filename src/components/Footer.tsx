import { BrandMark } from './BrandMark.tsx';
import type { AppRoute } from './Header.tsx';

interface FooterProps {
  onNavigate: (route: AppRoute) => void;
}

export function Footer({ onNavigate }: FooterProps) {
  return (
    <footer className="bg-navy-900 text-slate-300 border-t border-navy-800">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10 pb-10 border-b border-navy-800">
          <div className="md:col-span-5 space-y-3">
            <div className="inline-flex items-center gap-2.5">
              <BrandMark className="h-7 w-7" light />
              <span className="font-display text-lg font-bold tracking-tight text-white">
                CivicLens
              </span>
            </div>
            <p className="text-sm text-slate-300 max-w-md leading-relaxed">
              Your City. Your Voice. Our Responsibility. Report municipal infrastructure issues
              anonymously—no accounts, no login, and no personal data collected.
            </p>
            <p className="text-xs text-slate-400 max-w-md leading-relaxed">
              Department routing mappings are configurable for operational triage and do not imply
              an official live integration with municipal government systems.
            </p>
          </div>

          <div className="md:col-span-3 space-y-2.5">
            <h3 className="text-sm font-semibold text-white">Platform</h3>
            <ul className="space-y-2 text-sm">
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('home')}
                  className="text-slate-300 hover:text-white transition-colors cursor-pointer"
                >
                  Home
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('report')}
                  className="text-slate-300 hover:text-white transition-colors cursor-pointer"
                >
                  Report Anonymously
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('track')}
                  className="text-slate-300 hover:text-white transition-colors cursor-pointer"
                >
                  Track with Private Token
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('issues')}
                  className="text-slate-300 hover:text-white transition-colors cursor-pointer"
                >
                  Public Issue Feed
                </button>
              </li>
            </ul>
          </div>

          <div className="md:col-span-4 space-y-2.5">
            <h3 className="text-sm font-semibold text-white">Anonymous Privacy Guarantee</h3>
            <p className="text-xs text-slate-300 leading-relaxed">
              CivicLens never collects names, phone numbers, email addresses, passwords, usernames,
              ID documents, IP addresses, or device identifiers. Uploaded photographs should capture
              only the civic issue—not people or personal details.
            </p>
            <button
              type="button"
              onClick={() => onNavigate('admin')}
              className="text-xs font-medium text-teal-300 hover:text-white transition-colors cursor-pointer"
            >
              Operations Dashboard &rarr;
            </button>
          </div>
        </div>

        <div className="pt-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-slate-400">
          <p>&copy; {new Date().getFullYear()} CivicLens Platform. Anonymous civic reporting.</p>
          <p>Zero personal data stored.</p>
        </div>
      </div>
    </footer>
  );
}
