import { useParams, useNavigate } from 'react-router-dom';
import { HatchCheckMode } from '@/components/duties/HatchCheckMode';

export default function HatchRecord() {
  const { batchId } = useParams<{ batchId: string }>();
  const navigate = useNavigate();

  if (!batchId) {
    navigate('/incubation-batches');
    return null;
  }

  return (
    <HatchCheckMode
      batchId={batchId}
      onComplete={() => navigate('/incubation-batches')}
    />
  );
}
