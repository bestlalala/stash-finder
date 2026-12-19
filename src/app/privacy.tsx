import { LegalDocScreen } from '@/components/legal-doc';
import { privacyDoc } from '@/lib/legal';

const DOC = privacyDoc();

export default function Privacy() {
  return <LegalDocScreen kind="privacy" doc={DOC} />;
}
