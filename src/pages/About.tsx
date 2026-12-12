import { useData } from '../contexts/DataContextPublic';
import LegalPageLayout from '../components/public/LegalPageLayout';
import { DEFAULT_ABOUT_HTML } from '../lib/defaultLegalContent';

export default function About() {
  const { settings } = useData();
  return (
    <LegalPageLayout
      routePath="/about"
      heading="About Us"
      metaTitle={settings?.about_meta_title || 'About Us'}
      metaDescription={
        settings?.about_meta_description ||
        'Learn more about our platform mission, safe verification frameworks, threat monitoring standards, and stable node guidelines.'
      }
      statusLabel="Platform"
      statusValue="Verifiable & Transparent"
      emailLabel="Inquiries"
      rawContent={settings?.about_content}
      defaultHtml={DEFAULT_ABOUT_HTML}
    />
  );
}
