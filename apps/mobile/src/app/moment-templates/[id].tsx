import { useLocalSearchParams } from 'expo-router';
import { MomentTemplateScreen } from '../../features/moment-templates/moment-template-screen';

/** `/moment-templates/new` abre um template em branco. */
export default function MomentTemplateRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <MomentTemplateScreen templateId={id === 'new' ? null : id} />;
}
