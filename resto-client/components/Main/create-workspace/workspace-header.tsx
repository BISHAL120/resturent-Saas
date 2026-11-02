import Link from 'next/link'

const WorkspaceHeader = () => {
    return (
        <div className="text-center space-y-2 mt-10">
            <Link href="/" className="inline-flex items-center gap-2 font-bold text-xl">
                <div className="size-8 rounded-lg bg-primary text-primary-foreground flex items-center justify-center font-bold">
                    R
                </div>
                <span>RestoPlatform</span>
            </Link>
            <h1 className="text-2xl font-bold tracking-tight text-foreground">
                Create Your Restaurant Workspace
            </h1>
            <p className="text-sm text-muted-foreground">
                Get your own isolated website and subdomain for admin, manager, waiter, and kitchen staff.
            </p>
        </div>
    )
}

export default WorkspaceHeader