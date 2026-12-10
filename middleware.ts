import { NextResponse, type NextRequest } from "next/server";

/**
 * Isolaine est fermé : toutes les pages publiques sont redirigées de façon permanente (301)
 * vers la même adresse sur Destocklaine, qui partage le même catalogue.
 * Restent sur Isolaine : l'administration, les API (paiements passés, admin),
 * les fils de questions des clients et les liens de désinscription déjà envoyés.
 */
const TARGET = "https://destocklaine.com";
const KEEP = /^\/(admin|api|question|desinscription|_next)(\/|$)/;

export function middleware(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  if (KEEP.test(pathname)) return NextResponse.next();
  return NextResponse.redirect(`${TARGET}${pathname}${search}`, 301);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image).*)"],
};
