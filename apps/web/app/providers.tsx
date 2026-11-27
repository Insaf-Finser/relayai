
"use client";

import { Suspense, type ReactNode } from "react";
import { AuthProvider } from "../lib/auth-context";
import { SocketProvider } from "../lib/socket-context";
import SmoothScroll from "./SmoothScroll";

export default function Providers({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <AuthProvider>
      <SocketProvider>
        <Suspense fallback={null}>
          <SmoothScroll />
        </Suspense>
        {children}
      </SocketProvider>
    </AuthProvider>
  );
}
