export async function onRequestGet({ env }) {
  const configured = {
    user1: typeof env.ADMIN_USER_1 === "string" && env.ADMIN_USER_1.length > 0,
    pass1: typeof env.ADMIN_PASS_1 === "string" && env.ADMIN_PASS_1.length > 0,
    user2: typeof env.ADMIN_USER_2 === "string" && env.ADMIN_USER_2.length > 0,
    pass2: typeof env.ADMIN_PASS_2 === "string" && env.ADMIN_PASS_2.length > 0
  };

  return new Response(JSON.stringify({
    configured,
    account1Ready: configured.user1 && configured.pass1,
    account2Ready: configured.user2 && configured.pass2
  }), {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store"
    }
  });
}
