import { LegalDocScreen } from '@/components/legal-doc';
import { termsDoc } from '@/lib/legal';
import { FREE_LIMITS } from '@/lib/plan';

const DOC = termsDoc(FREE_LIMITS.aiTagsPerMonth);

export default function Terms() {
  return <LegalDocScreen kind="terms" doc={DOC} />;
}
