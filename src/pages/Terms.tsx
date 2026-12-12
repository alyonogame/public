import { useData } from '../contexts/DataContextPublic';
import LegalPageLayout from '../components/public/LegalPageLayout';
import { DEFAULT_TERMS_HTML } from '../lib/defaultLegalContent';

export default function Terms() {
  const { settings } = useData();
  return (
    <LegalPageLayout
      routePath="/terms"
      heading="Terms & Conditions"
      metaTitle={settings?.terms_meta_title || 'Terms of Service'}
      metaDescription={
        settings?.terms_meta_description || 'Review the Terms of Service and usage guidelines.'
      }
      statusLabel="Agreement Status"
      statusValue="Active & Binding"
      emailLabel="Support Contact"
      rawContent={settings?.terms_content}
      defaultHtml={DEFAULT_TERMS_HTML}
    />
  );
}
