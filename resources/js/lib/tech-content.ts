/**
 * Everything the public tech page says, in one place. Written for developers
 * and IT: every claim here can be checked in the code or the test suite, and
 * the gaps are listed as plainly as the strengths.
 */

export const techMeta = {
    title: 'freightOps: how it is built',
    description:
        'Notes for developers and IT: the stack, the design choices, how it is tested, what is still missing, and where a team could help.',
};

export const techHero = {
    title: 'How freightOps is built',
    subtitle:
        'Notes for developers and IT: the stack, the choices behind it, how it is tested, what is deliberately left out, and where a team could help. Everything here can be checked in the code.',
};

export const stack: { label: string; text: string }[] = [
    { label: 'Server', text: 'Laravel 13 on PHP 8.4' },
    { label: 'Screens', text: 'Inertia, React 19 and TypeScript' },
    { label: 'Look', text: 'Tailwind 4 and shadcn/ui, built for a tablet' },
    { label: 'Data', text: 'MySQL 8.4' },
    { label: 'Device', text: 'Installable app, with offline scanning' },
    {
        label: 'Hosting',
        text: 'One small server, built and deployed with Coolify',
    },
];

export const decisions: { title: string; text: string }[] = [
    {
        title: 'Every movement is an event that never changes',
        text: 'Scans and moves are written once to an event log. Each carries an id made on the device, so a scan retried over a bad connection is never counted twice.',
    },
    {
        title: 'Priorities are worked out, never stored',
        text: 'The Next up list is recalculated from service level, departure time and dangerous goods rules each time. It cannot go stale, and there is nothing to keep in step.',
    },
    {
        title: 'Rules are data, not code',
        text: 'Which dangerous goods can share a trailer lives in a table and is checked by one evaluator with its own tests. The rules are working rules still to be validated, and changing one does not need a release.',
    },
    {
        title: 'Scanning keeps working offline',
        text: 'A scan is queued in the browser and sent when the connection returns. The queue is covered by tests. It covers scanning today, not every action in the app.',
    },
    {
        title: 'Polling, not WebSockets',
        text: 'Live screens ask for updates on a timer. That is slower than pushing, but it needs no extra server, no queue worker and no ports to open. Background jobs are scheduled commands.',
    },
    {
        title: 'Reading a trailer photo happens in the browser',
        text: 'Finding the trailer number in a photo uses text recognition on the device, so it adds no server load. It reads a fleet number painted on the trailer; ordinary number plates are not read reliably yet. It is a best guess, and a person always confirms it.',
    },
    {
        title: 'The demo is safe to poke at',
        text: 'All names and freight in the demo are made up and refreshed every hour. Changes to the demo accounts are blocked, and public registration is off.',
    },
];

export const quality = {
    title: 'How it is tested',
    items: [
        'Hundreds of automated tests, including ones that scan the same pallet from two devices at once',
        'Unit tests for the parts that decide things: priority ranking, dangerous goods segregation and the must travel status',
        'End-to-end tests drive a real browser through the main flows, including offline',
        'Static analysis (PHPStan), code style (Pint, ESLint, Prettier) and full type checking',
        'All of it runs on every pull request, with the build actions pinned to exact versions',
    ],
};

export const security = {
    title: 'Security',
    inPlace: [
        'PIN sign-in is rate limited and locks an account after repeated wrong PINs',
        'Password, two-factor and passkeys for desktop and admin use',
        'Standard security headers on every response',
        'Photo links from a QR code are short lived, work for one thing only and are rate limited',
        'Nothing is in the app that needs a company system or real company data',
    ],
    notYet: [
        'No Content Security Policy yet. It needs nonces and its own testing',
        'No independent security review or penetration test',
        'Dependency audits are run by hand before a release, not on a schedule',
    ],
};

export const limits: string[] = [
    'Runs on a single server. Photos sit on a disk volume and should move to object storage before a second server',
    'No connection to any company system. Every list is pasted, scanned or typed in',
    'Offline covers scanning, not every action',
    'Error tracking is built in and switched on by adding a key',
    'Tested with demo data, not yet on real devices on a real floor',
];

export const help: { title: string; text: string }[] = [
    {
        title: 'Sign in',
        text: 'Single sign-on in place of PINs and passwords.',
    },
    {
        title: 'Where the lists come from',
        text: 'A feed of must travel connotes, and dangerous goods quantities as data rather than paperwork.',
    },
    {
        title: 'Hosting and storage',
        text: 'A proper home for the app and for photos, with backups.',
    },
    {
        title: 'A security review',
        text: 'Someone who does it for a living to find what I have missed.',
    },
    {
        title: 'Real devices',
        text: 'A trial with the actual scanners and tablets on the floor.',
    },
];
