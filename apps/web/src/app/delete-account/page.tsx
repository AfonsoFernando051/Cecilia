import { interfaceMessages as t } from '@missa/i18n';
import type { Metadata } from 'next';
import { DeleteAccountInfo } from '../../features/account-deletion/delete-account-info';

export const metadata: Metadata = { title: t.deletionPage.pageTitle };

export default async function DeleteAccountPage({
  searchParams,
}: {
  searchParams: Promise<{ requested?: string }>;
}) {
  const { requested } = await searchParams;
  return <DeleteAccountInfo requested={requested === '1'} />;
}
