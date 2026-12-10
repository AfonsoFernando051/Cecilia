export function GET() {
  const fingerprints = (process.env.INVITATION_ANDROID_SHA256 ?? '')
    .split(',')
    .map((value) => value.trim().toUpperCase())
    .filter((value) => /^(?:[A-F0-9]{2}:){31}[A-F0-9]{2}$/.test(value));
  if (!fingerprints.length) return new Response(null, { status: 404 });
  return Response.json([
    {
      relation: ['delegate_permission/common.handle_all_urls'],
      target: {
        namespace: 'android_app',
        package_name: 'br.com.missamusica',
        sha256_cert_fingerprints: fingerprints,
      },
    },
  ]);
}
