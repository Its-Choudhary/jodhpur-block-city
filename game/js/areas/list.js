// The places made by contributors: one file in this folder for each. Written by "npm run build"; do not edit by hand.
self.AREAS = [
];
if (typeof document !== 'undefined') for (const f of self.AREAS) document.write('<script src="js/areas/' + f + '.js"></' + 'script>');
else if (typeof importScripts === 'function') for (const f of self.AREAS) importScripts('areas/' + f + '.js');
