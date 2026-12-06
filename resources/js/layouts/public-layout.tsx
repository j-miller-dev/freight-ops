// The public landing page has no app chrome: no sidebar, no sign-in state.
export default function PublicLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    return <>{children}</>;
}
