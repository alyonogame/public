import { useData } from '../contexts/DataContextPublic';
import LegalPageLayout from '../components/public/LegalPageLayout';
import { DEFAULT_PRIVACY_HTML } from '../lib/defaultLegalContent';

export default function Privacy() {
  const { settings } = useData();
  return (
    <LegalPageLayout
      routePath="/privacy"
      heading="Privacy Policy"
      metaTitle={settings?.privacy_meta_title || 'Privacy Policy'}
      metaDescription={
        settings?.privacy_meta_description ||
        'Our official privacy guidelines explaining cookie protection, device logs, and storage obfuscation criteria.'
      }
      statusLabel="Security Status"
      statusValue="Secured & Active"
      emailLabel="Support Email"
      rawContent={settings?.privacy_content}
      defaultHtml={DEFAULT_PRIVACY_HTML}
    />
  );
}
