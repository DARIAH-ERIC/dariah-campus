"use client";

import { LogOutIcon, MenuIcon, XIcon } from "lucide-react";
import { usePathname } from "next/navigation";
import { type ReactNode, Suspense, useState } from "react";

import { AdminLink } from "#/app/(admin)/admin/_components/admin-link.tsx";
import type { AdminNavigationSection } from "#/lib/cms/navigation.ts";

interface AdminSidebarProps {
	brand: { name: string; logo: string };
	sections: Array<AdminNavigationSection>;
	userName: ReactNode;
}

/** The path is not known when prerendering, so the current page is only highlighted afterwards. */
export function AdminSidebar(props: Readonly<AdminSidebarProps>): ReactNode {
	return (
		<Suspense fallback={<Sidebar {...props} pathname="" />}>
			<CurrentSidebar {...props} />
		</Suspense>
	);
}

function CurrentSidebar(props: Readonly<AdminSidebarProps>): ReactNode {
	const pathname = usePathname();

	return <Sidebar {...props} pathname={pathname} />;
}

interface SidebarProps extends AdminSidebarProps {
	pathname: string;
}

function Sidebar(props: Readonly<SidebarProps>): ReactNode {
	const { brand, pathname, sections, userName } = props;

	const [isOpen, setIsOpen] = useState(false);

	function isCurrent(href: string): boolean {
		return href === "/admin" ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);
	}

	const [previousPathname, setPreviousPathname] = useState(pathname);

	/** The sidebar stays when navigating, so the menu on small screens has to be closed. */
	if (pathname !== previousPathname) {
		setPreviousPathname(pathname);
		setIsOpen(false);
	}

	const Icon = isOpen ? XIcon : MenuIcon;

	return (
		<div className="sticky z-30 flex flex-col border-border bg-sidebar text-sidebar-fg inset-bs-0 max-md:border-be md:block-dvh md:inline-64 md:shrink-0 md:border-e">
			<div className="flex shrink-0 items-center justify-between px-5 block-14">
				<AdminLink className="flex items-center gap-2.5 rounded-sm text-sm font-semibold" href="/admin">
					{/* oxlint-disable-next-line @next/next/no-img-element */}
					<img alt="" className="block-5 inline-5" src={brand.logo} />
					{brand.name}
				</AdminLink>
				<button
					aria-controls="admin-navigation"
					aria-expanded={isOpen}
					aria-label="Navigation"
					className="-me-2 rounded-md p-2 hover:bg-sidebar-accent md:hidden"
					onClick={() => {
						setIsOpen(!isOpen);
					}}
					type="button"
				>
					<Icon aria-hidden={true} className="block-5 inline-5" />
				</button>
			</div>
			<div
				className={`${isOpen ? "flex" : "hidden"} flex-1 flex-col min-block-0 max-md:block-[calc(100dvh-3.5rem)] md:flex`}
				id="admin-navigation"
			>
				<nav aria-label="CMS" className="flex flex-1 flex-col gap-5 overflow-y-auto p-3">
					<ul className="flex flex-col gap-0.5">
						<SidebarItem href="/admin" isCurrent={isCurrent("/admin")} label="Dashboard" />
					</ul>
					{sections.map((section, index) => {
						const id = `admin-navigation-section-${String(index + 1)}`;

						return (
							<div key={section.label} className="flex flex-col gap-1.5">
								<h2 className="px-3 text-xs font-bold tracking-wide text-muted-fg uppercase" id={id}>
									{section.label}
								</h2>
								<ul aria-labelledby={id} className="flex flex-col gap-0.5">
									{section.items.map((item) => (
										<SidebarItem key={item.href} href={item.href} isCurrent={isCurrent(item.href)} label={item.label} />
									))}
								</ul>
							</div>
						);
					})}
				</nav>
				<form
					action="/api/cms/auth/logout"
					className="flex shrink-0 items-center justify-between gap-2 border-bs border-border px-5 block-14"
					method="post"
				>
					<span className="truncate text-sm">{userName}</span>
					<button
						aria-label="Sign out"
						className="-me-2 rounded-md p-2 hover:bg-sidebar-accent"
						title="Sign out"
						type="submit"
					>
						<LogOutIcon aria-hidden={true} className="block-4 inline-4" />
					</button>
				</form>
			</div>
		</div>
	);
}

interface SidebarItemProps {
	href: string;
	isCurrent: boolean;
	label: string;
}

function SidebarItem(props: Readonly<SidebarItemProps>): ReactNode {
	const { href, isCurrent, label } = props;

	return (
		<li>
			<AdminLink
				aria-current={isCurrent ? "page" : undefined}
				className="relative flex items-center rounded-md px-3 text-sm text-muted-fg transition block-8 before:absolute before:rounded-full before:bg-primary before:opacity-0 before:inset-y-1.5 before:-inset-s-1.5 before:inline-1 hover:bg-sidebar-accent hover:text-fg aria-[current=page]:bg-sidebar-accent aria-[current=page]:font-semibold aria-[current=page]:text-fg aria-[current=page]:before:opacity-100"
				href={href}
			>
				<span className="truncate">{label}</span>
			</AdminLink>
		</li>
	);
}
