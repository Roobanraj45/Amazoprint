'use client';

import * as React from 'react';
import { SidebarProvider, Sidebar, SidebarHeader, SidebarContent, SidebarTrigger, SidebarInset, SidebarMenu, SidebarMenuItem, SidebarMenuButton, SidebarFooter } from "@/components/ui/sidebar"
import { LogOut, KeyRound, ShoppingBag, Home, Trophy, Users, Palette, Sparkles, Store, Package, DollarSign, Factory, ShieldCheck, Search, Scissors, FileArchive, Layers, BarChart3, CircleDollarSign, Receipt, Truck, MessageSquare, FlaskConical } from "lucide-react"
import Link from "next/link"
import { AmazoprintLogo } from '@/components/ui/logo';
import { useRouter, usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { motion } from "framer-motion";
import { getSession } from '@/app/actions/user-actions';
import { getUnreadMessageCount } from '@/app/actions/message-actions';
import { playSoftNotificationTone } from '@/lib/soft-sound';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator } from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';

type Session = Awaited<ReturnType<typeof getSession>>;

export default function AdminLayout({ children }: { children: React.ReactNode }) {
    const router = useRouter();
    const pathname = usePathname();
    const [session, setSession] = React.useState<Session | null>(null);
    const [loadingSession, setLoadingSession] = React.useState(true);
    const [unreadCount, setUnreadCount] = React.useState(0);

    React.useEffect(() => {
        getSession().then(s => {
            setSession(s);
            setLoadingSession(false);
        });
    }, []);

    const prevCountRef = React.useRef<number | null>(null);

    React.useEffect(() => {
        if (typeof window !== 'undefined' && 'Notification' in window) {
            if (Notification.permission === 'default') {
                Notification.permission === 'default' && Notification.requestPermission();
            }
        }
    }, []);

    React.useEffect(() => {
        const checkUnread = () => {
            if (typeof document !== 'undefined' && document.hidden) return;
            getUnreadMessageCount().then(count => {
                setUnreadCount(count);
                if (prevCountRef.current !== null && count > prevCountRef.current) {
                    playSoftNotificationTone();

                    // Native Notification
                    if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
                        new Notification('New Message', {
                            body: 'You have new unread messages.',
                            icon: '/favicon.ico',
                        });
                    }
                }
                prevCountRef.current = count;
            }).catch(err => console.error(err));
        };

        checkUnread();
        const interval = setInterval(checkUnread, 45000);
        const handleVisibility = () => {
            if (!document.hidden) checkUnread();
        };
        document.addEventListener('visibilitychange', handleVisibility);

        return () => {
            clearInterval(interval);
            document.removeEventListener('visibilitychange', handleVisibility);
        };
    }, [pathname]);

    const menuSections = [
        {
            title: "Core Overview",
            items: [
                { href: "/admin/dashboard", label: "Dashboard", icon: <Home size={14} />, color: "group-hover:text-blue-500" },
                { href: "/admin/reports", label: "Reports", icon: <BarChart3 size={14} />, color: "group-hover:text-violet-500" },
            ]
        },
        {
            title: "Store & Catalog",
            items: [
                { href: "/admin/collections", label: "Product Collections", icon: <Layers size={14} />, color: "group-hover:text-indigo-500" },
                { href: "/admin/products", label: "Products", icon: <ShoppingBag size={14} />, color: "group-hover:text-cyan-500" },
                { href: "/admin/pricing", label: "Pricing", icon: <DollarSign size={14} />, color: "group-hover:text-emerald-500" },
                { href: "/admin/addons", label: "Product Add-ons", icon: <Layers size={14} />, color: "group-hover:text-purple-500" },
                { href: "/admin/direct-selling", label: "Direct Selling", icon: <Store size={14} />, color: "group-hover:text-lime-500" },
            ]
        },
        {
            title: "Fulfillment",
            items: [
                { href: "/admin/orders", label: "Orders", icon: <Package size={14} />, color: "group-hover:text-indigo-500" },
                { href: "/admin/extract", label: "File Extract", icon: <FileArchive size={14} />, color: "group-hover:text-amber-600" },
            ]
        },
        {
            title: "Partner Networks",
            items: [
                { href: "/admin/users", label: "Users", icon: <Users size={14} />, color: "group-hover:text-sky-500" },
                { href: "/admin/users/messages", label: "Users Chat", icon: <MessageSquare size={14} />, color: "group-hover:text-indigo-500" },
                { href: "/admin/printers", label: "Printers", icon: <Factory size={14} />, color: "group-hover:text-blue-600" },
                { href: "/admin/printers/messages", label: "Printers Chat", icon: <MessageSquare size={14} />, color: "group-hover:text-emerald-500" },
                { href: "/admin/printers/shipments", label: "Shipping Reports", icon: <Truck size={14} />, color: "group-hover:text-cyan-600" },
                { href: "/admin/printer-invoices", label: "Printer Invoices", icon: <Receipt size={14} />, color: "group-hover:text-violet-500" },
                { href: "/admin/printers/subscriptions", label: "Printer Subscriptions", icon: <CircleDollarSign size={14} />, color: "group-hover:text-emerald-500" },
                { href: "/admin/printer-price-lists", label: "Printer Price Lists", icon: <DollarSign size={14} />, color: "group-hover:text-emerald-600" },
                { href: "/admin/printer-proposals", label: "Printer Suggestions", icon: <Sparkles size={14} />, color: "group-hover:text-indigo-500" },
            ]
        },
        {
            title: "Creative Hub",
            items: [
                { href: "/admin/contests", label: "Contests", icon: <Trophy size={14} />, color: "group-hover:text-orange-500" },
                { href: "/admin/payouts", label: "Freelancer Payouts", icon: <CircleDollarSign size={14} />, color: "group-hover:text-emerald-600" },
                { href: "/admin/designs", label: "Designs", icon: <Palette size={14} />, color: "group-hover:text-rose-500" },
                { href: "/admin/api-test", label: "API Test Sandbox", icon: <FlaskConical size={14} />, color: "group-hover:text-amber-500" },
            ]
        }
    ];

    const handleLogout = async () => {
        await fetch('/api/auth/logout', { method: 'POST' });
        router.push('/');
        router.refresh();
    }

    return (
        <SidebarProvider>
            <div className="flex h-screen w-full bg-[#f8fafc] dark:bg-zinc-950 overflow-hidden">
                <Sidebar collapsible="icon" className="border-r border-slate-200/60 dark:border-zinc-800/60 bg-white/80 dark:bg-zinc-950/80 backdrop-blur-xl">
                    <SidebarHeader className="h-16 border-b border-slate-200/60 dark:border-zinc-800/60">
                        <Link href="/admin/dashboard" className="flex items-center justify-center h-full w-full p-2">
                            <AmazoprintLogo isSimple className="w-full h-10 px-2" />
                        </Link>
                    </SidebarHeader>
                    
                    <SidebarContent className="px-2 pt-2 flex-1 space-y-4 overflow-y-auto no-scrollbar">
                        {menuSections.map((section) => (
                            <div key={section.title} className="space-y-1">
                                <div className="px-3 py-1 group-data-[collapsible=icon]:hidden">
                                    <span className="text-[9px] font-black text-slate-400 dark:text-zinc-500 uppercase tracking-widest">{section.title}</span>
                                </div>
                                <SidebarMenu>
                                    {section.items.map((item) => {
                                        const isActive = item.href === '/admin/dashboard'
                                            ? pathname === item.href
                                            : pathname.startsWith(item.href);
                                        return (
                                            <SidebarMenuItem key={item.label}>
                                                <SidebarMenuButton 
                                                    asChild 
                                                    className={cn(
                                                        "h-9 transition-all duration-200 rounded-lg group px-2",
                                                        isActive 
                                                            ? "bg-blue-600 text-white shadow-md shadow-blue-600/20 hover:bg-blue-700 hover:text-white" 
                                                            : "text-slate-500 hover:bg-slate-100 dark:hover:bg-zinc-900 dark:text-slate-400"
                                                    )}
                                                    tooltip={item.label}
                                                >
                                                    <Link href={item.href} className="flex items-center gap-2">
                                                        <div className={cn(
                                                            "transition-transform group-hover:scale-110",
                                                            !isActive && item.color
                                                        )}>
                                                            {item.icon}
                                                        </div>
                                                        <span className="font-bold text-xs tracking-tight group-data-[collapsible=icon]:hidden">{item.label}</span>
                                                        {isActive && (
                                                            <div className="ml-auto w-1.5 h-1.5 rounded-full bg-white animate-pulse group-data-[collapsible=icon]:hidden" />
                                                        )}
                                                    </Link>
                                                </SidebarMenuButton>
                                            </SidebarMenuItem>
                                        );
                                    })}
                                </SidebarMenu>
                            </div>
                        ))}
                    </SidebarContent>

                    <SidebarFooter className="p-2 border-t border-slate-200/60 dark:border-zinc-800/60 mt-auto bg-slate-50/50 dark:bg-zinc-900/30">
                        <SidebarMenu className="space-y-0.5">
                            <SidebarMenuItem>
                                <SidebarMenuButton 
                                    asChild
                                    className={cn(
                                        "h-9 rounded-lg transition-all px-2",
                                        pathname === "/admin/change-password" ? "bg-slate-200 dark:bg-zinc-800" : "text-slate-500 hover:bg-slate-200/50"
                                    )}
                                >
                                    <Link href="/admin/change-password">
                                        <ShieldCheck size={14} className="text-slate-500" />
                                        <span className="font-bold text-xs group-data-[collapsible=icon]:hidden">Security Settings</span>
                                    </Link>
                                </SidebarMenuButton>
                            </SidebarMenuItem>
                            
                            <SidebarMenuItem>
                                <SidebarMenuButton 
                                    onClick={handleLogout} 
                                    className="h-9 rounded-lg text-rose-500 hover:bg-rose-500/10 hover:text-rose-600 font-bold px-2 text-xs"
                                >
                                    <LogOut size={14} />
                                    <span className="group-data-[collapsible=icon]:hidden">Sign Out</span>
                                </SidebarMenuButton>
                            </SidebarMenuItem>
                        </SidebarMenu>
                    </SidebarFooter>
                </Sidebar>

                <SidebarInset className="bg-transparent overflow-hidden flex flex-col">
                    <header className="flex h-16 shrink-0 items-center justify-between gap-4 px-6 sticky top-0 z-30 bg-background/80 backdrop-blur-sm border-b border-slate-200/60 dark:border-zinc-800/60">
                        <div className="flex items-center gap-4">
                            <SidebarTrigger className="h-9 w-9" />
                        </div>
                        <div className="flex items-center gap-4">
                            <div className="relative hidden md:block">
                                <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                                <Input
                                    type="search"
                                    placeholder="Search..."
                                    className="pl-8 sm:w-[300px] md:w-[200px] lg:w-[300px] bg-muted/50"
                                />
                            </div>
                            {loadingSession ? (
                                <Skeleton className="h-10 w-10 rounded-full" />
                            ) : session ? (
                                <DropdownMenu>
                                    <DropdownMenuTrigger asChild>
                                        <Button variant="secondary" className="relative h-10 w-10 rounded-full">
                                            <Avatar className="h-9 w-9">
                                                <AvatarFallback>{session.name?.charAt(0).toUpperCase()}</AvatarFallback>
                                            </Avatar>
                                        </Button>
                                    </DropdownMenuTrigger>
                                    <DropdownMenuContent align="end">
                                        <DropdownMenuLabel>{session.name}</DropdownMenuLabel>
                                        <DropdownMenuSeparator />
                                        <DropdownMenuItem onClick={() => router.push('/admin/change-password')}>Security</DropdownMenuItem>
                                        <DropdownMenuItem>Support</DropdownMenuItem>
                                        <DropdownMenuSeparator />
                                        <DropdownMenuItem onClick={handleLogout} className="text-destructive">Logout</DropdownMenuItem>
                                    </DropdownMenuContent>
                                </DropdownMenu>
                            ) : null}
                        </div>
                    </header>
                    <main className="flex-1 overflow-y-auto no-scrollbar p-6">
                        {children}
                    </main>
                    {pathname !== '/admin/printers/messages' && (
                        <Link
                            href="/admin/printers/messages"
                            className="fixed bottom-6 right-6 z-50 flex h-14 w-14 items-center justify-center rounded-full bg-blue-600 text-white shadow-xl shadow-blue-600/35 transition-all duration-300 hover:scale-105 hover:bg-blue-700 active:scale-95 group"
                        >
                            <MessageSquare className="h-6 w-6 transition-transform group-hover:rotate-6" />
                            {unreadCount > 0 && (
                                <span className="absolute -top-1 -right-1 flex h-6 w-6 items-center justify-center rounded-full bg-rose-500 text-[10px] font-black text-white ring-4 ring-[#f8fafc] dark:ring-zinc-950 animate-bounce">
                                    {unreadCount}
                                </span>
                            )}
                        </Link>
                    )}
                </SidebarInset>
            </div>
        </SidebarProvider>
    )
}