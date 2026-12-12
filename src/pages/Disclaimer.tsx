import { useData } from '../contexts/DataContextPublic';
import LegalPageLayout from '../components/public/LegalPageLayout';
import { DEFAULT_DISCLAIMER_HTML } from '../lib/defaultLegalContent';

export default function Disclaimer() {
  const { settings } = useData();
  return (
    <LegalPageLayout
      routePath="/disclaimer"
      heading={settings?.disclaimer_heading || 'Disclaimer'}
      metaTitle={
        settings?.disclaimer_meta_title || settings?.disclaimer_heading || 'Disclaimer'
      }
      metaDescription={
        settings?.disclaimer_meta_description ||
        'Read the official disclaimer regarding the content and apps.'
      }
      statusLabel="Notice Type"
      statusValue="Liability Disclaimer"
      emailLabel="Support Desk"
      rawContent={settings?.disclaimer_text}
      defaultHtml={DEFAULT_DISCLAIMER_HTML}
    />
  );
}
