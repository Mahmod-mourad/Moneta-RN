// Takes back every switch and fault, and remembers how many transfers the bank has by now.
http.delete('http://localhost:3111/debug/faults');
http.delete('http://localhost:3111/debug/transfers/next');
output.before = json(http.get('http://localhost:3111/debug/transfers').body).items.length;
