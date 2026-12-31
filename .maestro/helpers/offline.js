// The phone says that it has no network (IS_ONLINE false), or has one again. Android has a switch
// for that. The simulator uses the network of this Mac, so there the app is told so by its debugger.
const said = http.post(`http://localhost:3112/${IS_ONLINE === 'true' ? 'online' : 'offline'}`, {
  body: '',
});
if (said.status !== 204) throw new Error(said.body);
