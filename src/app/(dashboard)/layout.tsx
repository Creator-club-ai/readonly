import { Sidebar } from "@/components/layout/Sidebar";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Menu } from "lucide-react";

export default function DashboardLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    return (
        <div className="flex h-screen w-full flex-col md:flex-row bg-sidebar overflow-hidden">
            {/* Mobile Header */}
            <div className="flex items-center justify-between px-4 py-3 md:hidden border-b border-border bg-sidebar">
                <span className="font-semibold">VisualDB</span>
                <Sheet>
                    <SheetTrigger asChild>
                        <Button variant="ghost" size="icon" className="-mr-2">
                            <Menu className="h-5 w-5" />
                        </Button>
                    </SheetTrigger>
                    <SheetContent side="left" className="p-0 w-64 [&>button]:hidden">
                        <Sidebar className="w-full border-none" />
                    </SheetContent>
                </Sheet>
            </div>

            {/* Desktop Sidebar (hidden on mobile) */}
            <div className="hidden md:flex">
                <Sidebar />
            </div>

            {/* Main content "Card" */}
            <main className="flex-1 min-w-0 flex flex-col h-full p-2 pt-0 md:p-2 md:pl-0">
                <div className="flex-1 overflow-auto rounded-xl border border-border bg-background shadow-sm">
                    <div className="mx-auto w-full max-w-6xl px-4 py-6 md:px-8 md:py-8">
                        {children}
                    </div>
                </div>
            </main>
        </div>
    );
}
