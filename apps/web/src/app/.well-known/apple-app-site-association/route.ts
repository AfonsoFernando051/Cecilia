export function GET() {
  const team = process.env.INVITATION_IOS_TEAM_ID;
  if (!team || !/^[A-Z0-9]{10}$/.test(team)) return new Response(null, { status: 404 });
  return Response.json({
    applinks: {
      details: [
        {
          appIDs: [`${team}.br.com.missamusica`],
          // Convite e repertório compartilhado (BR39) abrem no app; o resto fica na web.
          components: [{ '/': '/invite' }, { '/': '/shared-setlist' }],
        },
      ],
    },
  });
}
