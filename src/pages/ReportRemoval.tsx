import { useData } from '../contexts/DataContextPublic';
import LegalPageLayout from '../components/public/LegalPageLayout';
import { DEFAULT_REPORT_REMOVAL_HTML } from '../lib/defaultLegalContent';

export default function ReportRemoval() {
  const { settings } = useData();
  return (
    <LegalPageLayout
      routePath="/report-removal"
      heading="Report & Removal Policy"
      metaTitle={settings?.report_removal_meta_title || 'Report & Removal'}
      metaDescription={
        settings?.report_removal_meta_description ||
        'Report content or request removal of specific applications.'
      }
      statusLabel="DMCA & Takedowns"
      statusValue="Active 24/7"
      emailLabel="Compliance Desk"
      rawContent={settings?.report_removal_content}
      defaultHtml={DEFAULT_REPORT_REMOVAL_HTML}
    />
  );
}
