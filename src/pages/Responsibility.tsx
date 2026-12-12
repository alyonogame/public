import { useData } from '../contexts/DataContextPublic';
import LegalPageLayout from '../components/public/LegalPageLayout';
import { DEFAULT_RESPONSIBILITY_HTML } from '../lib/defaultLegalContent';

export default function Responsibility() {
  const { settings } = useData();
  return (
    <LegalPageLayout
      routePath="/responsibility"
      heading="Platform Responsibility Clause"
      metaTitle={settings?.responsibility_meta_title || 'Responsible Gaming'}
      metaDescription={
        settings?.responsibility_meta_description ||
        'Information and resources for responsible gaming and app usage.'
      }
      statusLabel="Safety & Compliance"
      statusValue="Verified Policy"
      emailLabel="Helpdesk"
      rawContent={settings?.responsibility_content}
      defaultHtml={DEFAULT_RESPONSIBILITY_HTML}
    />
  );
}
