import React from 'react';
import { Link } from 'react-router-dom';
import { 
  Facebook, 
  Instagram, 
  Twitter, 
  Linkedin, 
  Youtube 
} from 'lucide-react';
import { useData } from '../../contexts/DataContextPublic';
import { resolveSiteLogoUrl, getSizedLogoUrl } from '../../seo/utils';

export function PublicFooter() {
  const { settings } = useData();
  const siteTitle = settings?.site_title || '';
  const resolvedLogoUrl = resolveSiteLogoUrl(settings);
  const [logoErrorStage, setLogoErrorStage] = React.useState<0 | 1 | 2>(0);

  React.useEffect(() => {
    setLogoErrorStage(0);
  }, [resolvedLogoUrl]);

  const optimizedFooterLogo = resolvedLogoUrl ? getSizedLogoUrl(resolvedLogoUrl, 160, 'auto', 'c_fit') : '';
  const activeFooterLogo = logoErrorStage === 0 ? optimizedFooterLogo : resolvedLogoUrl;

  const directoryLinks = [
    { label: 'All Apps', to: '/' },
    { label: 'New Apps', to: '/new-apps' },
    { label: 'Categories', to: '/categories' },
    { label: 'Industry News', to: '/news' },
    { label: 'Video Reviews', to: '/videos' },
  ];

  const complianceLinks = [
    { label: 'Privacy Policy', to: '/privacy' },
    { label: 'Terms of Service', to: '/terms' },
    { label: 'Ethics Policy', to: '/ethics' },
    { label: 'Legal Notice', to: '/notice' },
    { label: 'Disclaimer', to: '/disclaimer' },
  ];

  const companyLinks = [
    { label: 'About Us', to: '/about' },
    { label: 'FAQ', to: '/faq' },
    { label: 'Developer Team', to: '/developers' },
    { label: 'Contact Support', to: '/contact' },
    { label: 'Responsible Gaming', to: '/responsibility' },
    { label: 'Report / DMCA', to: '/report-removal' },
  ];

  const socialBtnClass =
    'w-9 h-9 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white hover:border-zinc-300 dark:hover:border-zinc-700 flex items-center justify-center transition-colors';

  return (
    <footer suppressHydrationWarning={true} className="w-full mt-8 sm:mt-12 bg-zinc-50 dark:bg-[#060913] text-zinc-600 dark:text-zinc-400 border-t border-zinc-200 dark:border-zinc-800/90 transition-colors select-none cv-auto">
      <div className="w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 sm:pt-8 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:pb-8">
        
        {/* Brand Header Line */}
        {(siteTitle || (activeFooterLogo && logoErrorStage < 2)) && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-4 pb-5 border-b border-zinc-200/80 dark:border-zinc-800/80 mb-6">
            <Link 
              to="/" 
              className="text-base sm:text-lg font-bold tracking-tight text-zinc-900 dark:text-white hover:opacity-80 transition-opacity inline-flex items-center gap-2 w-fit"
              aria-label={`${siteTitle || 'Homepage'}`}
            >
              {activeFooterLogo && logoErrorStage < 2 && (
                <img
                  src={activeFooterLogo}
                  width={26}
                  height={26}
                  loading="lazy"
                  decoding="async"
                  alt=""
                  aria-hidden="true"
                  className="w-6 h-6 object-contain shrink-0"
                  onError={() => {
                    setLogoErrorStage(prev => (prev === 0 && optimizedFooterLogo !== resolvedLogoUrl ? 1 : 2));
                  }}
                />
              )}
              {siteTitle && <span>{siteTitle}</span>}
            </Link>
          </div>
        )}

        {/* Clean 3-Column Editorial Navigation Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-6 sm:gap-8 mb-6 sm:mb-8 text-left">
          
          {/* Column 1: Directory */}
          <div className="flex flex-col">
            <h2 className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 uppercase tracking-wider mb-2.5">
              Directory
            </h2>
            <ul className="space-y-0.5">
              {directoryLinks.map((item) => (
                <li key={item.to}>
                  <Link
                    to={item.to}
                    className="inline-flex items-center text-[13px] text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white min-h-[36px] sm:min-h-[28px] transition-colors"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Column 2: Compliance & Legal */}
          <div className="flex flex-col">
            <h2 className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 uppercase tracking-wider mb-2.5">
              Compliance
            </h2>
            <ul className="space-y-0.5">
              {complianceLinks.map((item) => (
                <li key={item.to}>
                  <Link
                    to={item.to}
                    className="inline-flex items-center text-[13px] text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white min-h-[36px] sm:min-h-[28px] transition-colors"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Column 3: Company */}
          <div className="flex flex-col col-span-2 sm:col-span-1">
            <h2 className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 uppercase tracking-wider mb-2.5">
              Company
            </h2>
            <ul className="grid grid-cols-2 sm:grid-cols-1 gap-x-6 gap-y-0.5">
              {companyLinks.map((item) => (
                <li key={item.to}>
                  <Link
                    to={item.to}
                    className="inline-flex items-center text-[13px] text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white min-h-[36px] sm:min-h-[28px] transition-colors"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

        </div>

        {/* Bottom Bar: Copyright & Social Links */}
        <div className="pt-5 border-t border-zinc-200/80 dark:border-zinc-800/80 flex flex-col sm:flex-row items-center justify-between gap-3">
          <p className="text-xs text-zinc-500 dark:text-zinc-400 text-center sm:text-left">
            &copy; {new Date().getFullYear()}{siteTitle ? <> <span className="font-medium text-zinc-800 dark:text-zinc-200">{siteTitle}</span>.</> : ''} All rights reserved.
          </p>

          {(settings?.social_links?.facebook ||
            settings?.social_links?.instagram ||
            settings?.social_links?.youtube ||
            settings?.social_links?.twitter ||
            settings?.social_links?.linkedin) && (
            <div className="flex items-center gap-2">
              {settings?.social_links?.facebook && (
                <a 
                  aria-label="Facebook" 
                  href={settings.social_links.facebook} 
                  target="_blank" 
                  rel="noopener noreferrer" 
                  className={socialBtnClass}
                >
                  <Facebook className="w-4 h-4 fill-current" aria-hidden="true" />
                </a>
              )}

              {settings?.social_links?.instagram && (
                <a 
                  aria-label="Instagram" 
                  href={settings.social_links.instagram} 
                  target="_blank" 
                  rel="noopener noreferrer" 
                  className={socialBtnClass}
                >
                  <Instagram className="w-4 h-4" aria-hidden="true" />
                </a>
              )}

              {settings?.social_links?.youtube && (
                <a 
                  aria-label="YouTube" 
                  href={settings.social_links.youtube} 
                  target="_blank" 
                  rel="noopener noreferrer" 
                  className={socialBtnClass}
                >
                  <Youtube className="w-4 h-4 fill-current" aria-hidden="true" />
                </a>
              )}

              {settings?.social_links?.twitter && (
                <a 
                  aria-label="Twitter" 
                  href={settings.social_links.twitter} 
                  target="_blank" 
                  rel="noopener noreferrer" 
                  className={socialBtnClass}
                >
                  <Twitter className="w-4 h-4 fill-current" aria-hidden="true" />
                </a>
              )}

              {settings?.social_links?.linkedin && (
                <a 
                  aria-label="LinkedIn" 
                  href={settings.social_links.linkedin} 
                  target="_blank" 
                  rel="noopener noreferrer" 
                  className={socialBtnClass}
                >
                  <Linkedin className="w-4 h-4 fill-current" aria-hidden="true" />
                </a>
              )}
            </div>
          )}

        </div>

      </div>
    </footer>
  );
}

export default PublicFooter;
