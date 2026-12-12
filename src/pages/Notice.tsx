import { useData } from '../contexts/DataContextPublic';
import LegalPageLayout from '../components/public/LegalPageLayout';
import { DEFAULT_NOTICE_HTML } from '../lib/defaultLegalContent';

export default function Notice() {
  const { settings } = useData();
  return (
    <LegalPageLayout
      routePath="/notice"
      heading={settings?.important_notice_heading || 'Important Notice'}
      metaTitle={
        settings?.notice_meta_title || settings?.important_notice_heading || 'Legal Notice'
      }
      metaDescription={
        settings?.notice_meta_description ||
        'Important legal notices and compliance information.'
      }
      statusLabel="Advisory Type"
      statusValue="Official Platform Notice"
      emailLabel="Support Contact"
      rawContent={settings?.important_notice}
      defaultHtml={DEFAULT_NOTICE_HTML}
    />
  );
}
