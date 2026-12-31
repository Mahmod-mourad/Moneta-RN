// Takes back every switch and fault. What was paid stays.
http.delete('http://localhost:3111/debug/faults');
http.delete('http://localhost:3111/debug/transfers/next');
// A name of its own for this run, to count its transfers.
output.name = `Sam ${Date.now().toString(36)}`;
