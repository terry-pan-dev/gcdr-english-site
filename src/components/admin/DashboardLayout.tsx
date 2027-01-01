import { lazy, Suspense, useState, useEffect } from "react";
import { AdminManager } from "./AdminManager";
import { BlogList } from "./BlogList";
import { MediaManager } from "./MediaManager";
import { MantraManager } from "./MantraManager";
import { MemberManager, preloadMembers } from "./MemberManager";
import type { ListedBlog } from "../../lib/admin-api";
import { authApi, blogApi } from "../../lib/admin-api";
import { LOGIN_REDIRECT_KEY } from "../../lib/admin-access";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarInset,
  SidebarTrigger,
} from "../ui/sidebar";
import { Button } from "../ui/button";
import {
  FileText,
  Flower2,
  Image,
  LogOut,
  Plus,
  ShieldCheck,
  Users,
} from "lucide-react";
import { cn } from "../ui/utils";
import { Toaster } from "../ui/sonner";

// The editor is the largest part of the dashboard, and the list does not need it
const loadEditor = () => import("./BlogEditor");
const BlogEditor = lazy(async () => ({
  default: (await loadEditor()).BlogEditor,
}));

type View = "blogs" | "editor" | "media" | "members" | "mantra" | "admins";
type EditorMode = "new" | "edit";

export function DashboardLayout() {
  const [currentView, setCurrentView] = useState<View>("blogs");
  const [editorMode, setEditorMode] = useState<EditorMode>("new");
  const [selectedBlogId, setSelectedBlogId] = useState<string | null>(null);
  const [blogs, setBlogs] = useState<ListedBlog[]>([]);
  const [loading, setLoading] = useState(true);

  const loadBlogs = async () => {
    setLoading(true);
    try {
      console.log("DashboardLayout: Loading blogs...");
      const result = await blogApi.list();
      console.log("DashboardLayout: Blog API result:", result);

      if (result.error) {
        console.error("DashboardLayout: Error loading blogs:", result.error);
        // Still set blogs to empty array and stop loading
        setBlogs([]);
      } else if (result.data) {
        console.log(
          "DashboardLayout: Blogs loaded:",
          result.data.blogs?.length || 0,
          "blogs",
        );
        setBlogs(result.data.blogs || []);
      } else {
        console.warn("DashboardLayout: No data or error in result");
        setBlogs([]);
      }
    } catch (error: any) {
      console.error("DashboardLayout: Exception loading blogs:", error);
      setBlogs([]);
    } finally {
      console.log("DashboardLayout: Setting loading to false");
      setLoading(false);
    }
  };

  useEffect(() => {
    // The server accepted the login, so the login page needs no loop check.
    sessionStorage.removeItem(LOGIN_REDIRECT_KEY);
    // Load blogs on mount - authentication is already verified by the middleware
    void loadBlogs().then(() => {
      // The next views open without a wait. A failure here is not a problem,
      // because each view loads its parts again when it opens.
      void preloadMembers();
      loadEditor().catch(() => {});
    });
  }, []);

  const handleNewBlog = () => {
    setEditorMode("new");
    setSelectedBlogId(null);
    setCurrentView("editor");
  };

  const handleEditBlog = (id: string) => {
    setEditorMode("edit");
    setSelectedBlogId(id);
    setCurrentView("editor");
  };

  const handleBackToList = () => {
    setCurrentView("blogs");
    loadBlogs();
  };

  const handleLogout = async () => {
    await authApi.logout();
    window.location.href = "/admin/login";
  };

  // Show loading state only for blogs view
  // But still render the sidebar so users can navigate
  if (loading && currentView === "blogs") {
    return (
      <SidebarProvider>
        <div className="h-screen flex w-full overflow-hidden">
          <Sidebar collapsible="icon">
            <SidebarHeader className="border-b h-16 flex items-center justify-center">
              <div className="flex items-center gap-2 px-4 group-data-[collapsible=icon]:px-0">
                <h2 className="text-lg font-semibold group-data-[collapsible=icon]:hidden">
                  Admin Dashboard
                </h2>
              </div>
            </SidebarHeader>
            <SidebarContent>
              <SidebarGroup>
                <SidebarGroupContent>
                  <SidebarMenu>
                    <SidebarMenuItem>
                      <SidebarMenuButton
                        onClick={handleNewBlog}
                        tooltip="New Blog Post"
                        className="hover:bg-slate-100 hover:text-slate-900 transition-colors"
                      >
                        <Plus className="size-4" />
                        <span>New Blog Post</span>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                    <SidebarMenuItem>
                      <SidebarMenuButton
                        onClick={() => setCurrentView("blogs")}
                        isActive={true}
                        tooltip="View All Blogs"
                        className="bg-blue-50 text-blue-900 font-semibold hover:bg-blue-100 transition-colors"
                      >
                        <FileText className="size-4" />
                        <span>Blog Posts</span>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                    <SidebarMenuItem>
                      <SidebarMenuButton
                        onClick={() => setCurrentView("media")}
                        tooltip="Media Library"
                        className="hover:bg-slate-100 hover:text-slate-900 transition-colors"
                      >
                        <Image className="size-4" />
                        <span>Media</span>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                    <SidebarMenuItem>
                      <SidebarMenuButton
                        onClick={() => setCurrentView("members")}
                        tooltip="Members"
                        className="hover:bg-slate-100 hover:text-slate-900 transition-colors"
                      >
                        <Users className="size-4" />
                        <span>Members</span>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                    <SidebarMenuItem>
                      <SidebarMenuButton
                        onClick={() => setCurrentView("mantra")}
                        tooltip="Guan Yin Mantra"
                        className="hover:bg-slate-100 hover:text-slate-900 transition-colors"
                      >
                        <Flower2 className="size-4" />
                        <span>Guan Yin Mantra</span>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                    <SidebarMenuItem>
                      <SidebarMenuButton
                        onClick={() => setCurrentView("admins")}
                        tooltip="Admins"
                        className="hover:bg-slate-100 hover:text-slate-900 transition-colors"
                      >
                        <ShieldCheck className="size-4" />
                        <span>Admins</span>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  </SidebarMenu>
                </SidebarGroupContent>
              </SidebarGroup>
            </SidebarContent>
            <SidebarFooter className="border-t">
              <SidebarMenu>
                <SidebarMenuItem>
                  <SidebarMenuButton onClick={handleLogout} tooltip="Logout">
                    <LogOut className="size-4" />
                    <span>Logout</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              </SidebarMenu>
            </SidebarFooter>
          </Sidebar>
          <SidebarInset className="flex flex-col">
            <div className="border-b bg-background h-16">
              <div className="flex h-16 items-center gap-2 px-4">
                <SidebarTrigger className="-ml-1" />
                <span className="text-muted-foreground">Loading blogs...</span>
              </div>
            </div>
            <div className="flex-1 flex items-center justify-center">
              <div className="text-muted-foreground">Loading blogs...</div>
            </div>
          </SidebarInset>
        </div>
      </SidebarProvider>
    );
  }

  return (
    <SidebarProvider>
      <div className="h-screen flex w-full overflow-hidden">
        <Sidebar collapsible="icon">
          <SidebarHeader className="border-b h-16 flex items-center justify-center">
            <div className="flex items-center gap-2 px-4 group-data-[collapsible=icon]:px-0">
              <h2 className="text-lg font-semibold group-data-[collapsible=icon]:hidden">
                Admin Dashboard
              </h2>
            </div>
          </SidebarHeader>
          <SidebarContent>
            <SidebarGroup>
              <SidebarGroupContent>
                <SidebarMenu>
                  <SidebarMenuItem>
                    <SidebarMenuButton
                      onClick={handleNewBlog}
                      isActive={currentView === "editor"}
                      tooltip="New Blog Post"
                      className={cn(
                        "hover:bg-slate-100 hover:text-slate-900 transition-colors",
                        currentView === "editor" &&
                          "bg-blue-50 text-blue-900 font-semibold hover:bg-blue-100",
                      )}
                    >
                      <Plus className="size-4" />
                      <span>New Blog Post</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                  <SidebarMenuItem>
                    <SidebarMenuButton
                      onClick={() => setCurrentView("blogs")}
                      isActive={currentView === "blogs"}
                      tooltip="View All Blogs"
                      className={cn(
                        "hover:bg-slate-100 hover:text-slate-900 transition-colors",
                        currentView === "blogs" &&
                          "bg-blue-50 text-blue-900 font-semibold hover:bg-blue-100",
                      )}
                    >
                      <FileText className="size-4" />
                      <span>Blog Posts</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                  <SidebarMenuItem>
                    <SidebarMenuButton
                      onClick={() => setCurrentView("media")}
                      isActive={currentView === "media"}
                      tooltip="Media Library"
                      className={cn(
                        "hover:bg-slate-100 hover:text-slate-900 transition-colors",
                        currentView === "media" &&
                          "bg-blue-50 text-blue-900 font-semibold hover:bg-blue-100",
                      )}
                    >
                      <Image className="size-4" />
                      <span>Media</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                  <SidebarMenuItem>
                    <SidebarMenuButton
                      onClick={() => setCurrentView("members")}
                      isActive={currentView === "members"}
                      tooltip="Members"
                      className={cn(
                        "hover:bg-slate-100 hover:text-slate-900 transition-colors",
                        currentView === "members" &&
                          "bg-blue-50 text-blue-900 font-semibold hover:bg-blue-100",
                      )}
                    >
                      <Users className="size-4" />
                      <span>Members</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                  <SidebarMenuItem>
                    <SidebarMenuButton
                      onClick={() => setCurrentView("mantra")}
                      isActive={currentView === "mantra"}
                      tooltip="Guan Yin Mantra"
                      className={cn(
                        "hover:bg-slate-100 hover:text-slate-900 transition-colors",
                        currentView === "mantra" &&
                          "bg-blue-50 text-blue-900 font-semibold hover:bg-blue-100",
                      )}
                    >
                      <Flower2 className="size-4" />
                      <span>Guan Yin Mantra</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                  <SidebarMenuItem>
                    <SidebarMenuButton
                      onClick={() => setCurrentView("admins")}
                      isActive={currentView === "admins"}
                      tooltip="Admins"
                      className={cn(
                        "hover:bg-slate-100 hover:text-slate-900 transition-colors",
                        currentView === "admins" &&
                          "bg-blue-50 text-blue-900 font-semibold hover:bg-blue-100",
                      )}
                    >
                      <ShieldCheck className="size-4" />
                      <span>Admins</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          </SidebarContent>
          <SidebarFooter className="border-t">
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton onClick={handleLogout} tooltip="Logout">
                  <LogOut className="size-4" />
                  <span>Logout</span>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarFooter>
        </Sidebar>
        <SidebarInset className="flex flex-col h-full overflow-hidden">
          {currentView === "blogs" && (
            <>
              <div className="border-b bg-background h-16">
                <div className="flex h-16 items-center justify-between px-4">
                  <div className="flex items-center gap-2">
                    <SidebarTrigger className="-ml-1" />
                    <h1 className="text-2xl font-semibold">Blog Posts</h1>
                  </div>
                  <Button onClick={handleNewBlog}>
                    <Plus className="mr-2 size-4" />
                    New Blog Post
                  </Button>
                </div>
              </div>
              <div className="flex-1 overflow-auto p-6">
                <BlogList
                  blogs={blogs}
                  onEdit={handleEditBlog}
                  onDelete={loadBlogs}
                />
              </div>
            </>
          )}

          {currentView === "editor" && (
            <Suspense
              fallback={
                <div className="flex-1 flex items-center justify-center text-muted-foreground">
                  Loading editor...
                </div>
              }
            >
              <BlogEditor
                mode={editorMode}
                blogId={selectedBlogId}
                onBack={handleBackToList}
                onSave={loadBlogs}
                blogs={blogs}
              />
            </Suspense>
          )}

          {currentView === "media" && <MediaManager />}

          {currentView === "members" && <MemberManager />}
          {currentView === "mantra" && <MantraManager />}
          {currentView === "admins" && <AdminManager />}
        </SidebarInset>
      </div>
      <Toaster position="top-right" />
    </SidebarProvider>
  );
}
