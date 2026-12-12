import { useData } from '../contexts/DataContextPublic';
import LegalPageLayout from '../components/public/LegalPageLayout';
import { DEFAULT_ETHICS_HTML } from '../lib/defaultLegalContent';

export default function Ethics() {
  const { settings } = useData();
  return (
    <LegalPageLayout
      routePath="/ethics"
      heading={settings?.ethics_heading || 'Ethics & Safety'}
      metaTitle={settings?.ethics_meta_title || settings?.ethics_heading || 'Ethics & Safety'}
      metaDescription={
        settings?.ethics_meta_description ||
        'Our commitment to ethics, safety, and transparent reviews.'
      }
      statusLabel="Policy Status"
      statusValue="Active & Enforced"
      emailLabel="Compliance Contact"
      rawContent={settings?.ethics_discrimination_text}
      defaultHtml={DEFAULT_ETHICS_HTML}
    />
  );
}
