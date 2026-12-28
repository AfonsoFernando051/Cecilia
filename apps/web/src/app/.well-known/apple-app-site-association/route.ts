export function GET() {
  const team = process.env.INVITATION_IOS_TEAM_ID;
  if (!team || !/^[A-Z0-9]{10}$/.test(team)) return new Response(null, { status: 404 });
  return Response.json({
    applinks: {
      details: [
        {
          appIDs: [`${team}.br.com.cecilia`],
          // Os convites e o repertório compartilhado (BR40, BR62) abrem no app; o resto, na web.
          components: [{ '/': '/invite' }, { '/': '/event-invite' }, { '/': '/shared-setlist' }],
        },
      ],
    },
  });
}
