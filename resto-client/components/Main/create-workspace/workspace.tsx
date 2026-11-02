import WorkspaceForm from "./workspce-form"
import WorkspaceHeader from "./workspace-header"

export default function CreateWorkspace() {
  return (
    <div className="flex min-h-screen flex-col justify-center bg-background px-4 py-12 sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-xl">
        <WorkspaceHeader />
        <WorkspaceForm />
      </div>
    </div>
  )
}
