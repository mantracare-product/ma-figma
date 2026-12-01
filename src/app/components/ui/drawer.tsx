"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { Drawer as DrawerPrimitive } from "vaul";

import { cn } from "./utils";

interface CustomDrawerProps {
  isOpen?: boolean;
  onClose?: () => void;
  title?: React.ReactNode;
  tabs?: React.ReactNode;
  footer?: React.ReactNode;
  children?: React.ReactNode;
  maxWidth?: string;
  zIndex?: number; // add this
  headerClassName?: string;
  bodyClassName?: string;
}

type DrawerProps = CustomDrawerProps & React.ComponentProps<typeof DrawerPrimitive.Root>;

function CustomSideDrawer({
  isOpen,
  onClose,
  title,
  tabs,
  footer,
  children,
  maxWidth = "sm:max-w-xl",
  zIndex = 9999, // add this
  headerClassName,
  bodyClassName,
}: {
  isOpen: boolean;
  onClose: () => void;
  title?: React.ReactNode;
  tabs?: React.ReactNode;
  footer?: React.ReactNode;
  children?: React.ReactNode;
  maxWidth?: string;
  zIndex?: number; // add this
  headerClassName?: string;
  bodyClassName?: string;
}) {
  const [shouldRender, setShouldRender] = React.useState(isOpen);
  const [animate, setAnimate] = React.useState(false);

  React.useEffect(() => {
    if (isOpen) {
      setShouldRender(true);
      const timer = setTimeout(() => setAnimate(true), 10);
      if (typeof document !== "undefined") {
        document.body.style.overflow = "hidden";
      }
      return () => clearTimeout(timer);
    } else {
      setAnimate(false);
      const timer = setTimeout(() => setShouldRender(false), 300);
      if (typeof document !== "undefined") {
        document.body.style.overflow = "unset";
      }
      return () => clearTimeout(timer);
    }
  }, [isOpen]);

  React.useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    if (isOpen) {
      if (typeof document !== "undefined") {
        document.addEventListener("keydown", handleEscape);
      }
    }
    return () => {
      if (typeof document !== "undefined") {
        document.removeEventListener("keydown", handleEscape);
      }
    };
  }, [isOpen, onClose]);

  // Clean up overflow on unmount
  React.useEffect(() => {
    return () => {
      if (typeof document !== "undefined") {
        document.body.style.overflow = "unset";
      }
    };
  }, []);

  if (!shouldRender) return null;

  return createPortal(
    <div className="fixed inset-0 flex justify-end overflow-hidden"
      style={{ zIndex: zIndex }}
    >
      {/* Backdrop overlay */}
      <div
        className={`fixed inset-0 bg-slate-900/40 backdrop-blur-xs transition-opacity duration-300 ease-out ${
          animate ? "opacity-100" : "opacity-0"
        }`}
        onClick={onClose}
      />

      {/* Side Panel Drawer */}
      <div
        className={`relative w-full ${maxWidth} bg-white shadow-2xl h-full flex flex-col z-50 transform transition-transform duration-300 ease-out border-l border-slate-200/80 overflow-visible ${
          animate ? "translate-x-0" : "translate-x-full"
        }`}
      >
        {/* Floating Outside-Left Close Button */}
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 -left-10 w-10 h-10 rounded-l-full bg-[#1E293B] hover:bg-slate-900 text-white shadow-lg flex items-center justify-center transition-colors cursor-pointer z-50"
          title="Close (Esc)"
          aria-label="Close drawer"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Pearl-White Header */}
        <div
          className={cn(
            "flex items-center justify-between px-6 bg-[#FCFCFD] flex-shrink-0",
            tabs ? "pt-5 pb-3" : "py-4 border-b border-slate-100",
            headerClassName
          )}
        >
          <div className="flex-1 min-w-0">
            {typeof title === "string" ? (
              <h2 className="text-[17px] font-bold text-slate-900 truncate" style={{ fontFamily: "Outfit, sans-serif" }}>
                {title}
              </h2>
            ) : (
              title
            )}
          </div>
        </div>

        {/* Optional Seamless Tabs Bar */}
        {tabs && (
          <div className="flex-shrink-0 bg-[#FCFCFD] border-b border-slate-100 px-6">
            {tabs}
          </div>
        )}

        {/* Body */}
        <div className={cn("flex-1 overflow-y-auto p-6 min-h-0 bg-white", bodyClassName)}>
          {children}
        </div>

        {/* Footer */}
        {footer && (
          <div className="flex items-center justify-end gap-3 p-6 border-t border-gray-100 bg-gray-50 flex-shrink-0">
            {footer}
          </div>
        )}
      </div>
    </div>,
    document.body
  );
}

function Drawer({
  isOpen,
  onClose,
  title,
  tabs,
  footer,
  children,
  maxWidth,
  zIndex, // add this
  headerClassName,
  bodyClassName,
  ...props
}: DrawerProps) {
  if (isOpen !== undefined) {
    return (
      <CustomSideDrawer
        isOpen={isOpen}
        onClose={onClose || (() => {})}
        title={title}
        tabs={tabs}
        footer={footer}
        maxWidth={maxWidth}
        zIndex={zIndex} // add this
        headerClassName={headerClassName}
        bodyClassName={bodyClassName}
      >
        {children}
      </CustomSideDrawer>
    );
  }

  return <DrawerPrimitive.Root data-slot="drawer" {...props}>{children}</DrawerPrimitive.Root>;
}

function DrawerTrigger({
  ...props
}: React.ComponentProps<typeof DrawerPrimitive.Trigger>) {
  return <DrawerPrimitive.Trigger data-slot="drawer-trigger" {...props} />;
}

function DrawerPortal({
  ...props
}: React.ComponentProps<typeof DrawerPrimitive.Portal>) {
  return <DrawerPrimitive.Portal data-slot="drawer-portal" {...props} />;
}

function DrawerClose({
  ...props
}: React.ComponentProps<typeof DrawerPrimitive.Close>) {
  return <DrawerPrimitive.Close data-slot="drawer-close" {...props} />;
}

function DrawerOverlay({
  className,
  ...props
}: React.ComponentProps<typeof DrawerPrimitive.Overlay>) {
  return (
    <DrawerPrimitive.Overlay
      data-slot="drawer-overlay"
      className={cn(
        "data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 fixed inset-0 z-50 bg-black/50",
        className,
      )}
      {...props}
    />
  );
}

function DrawerContent({
  className,
  children,
  ...props
}: React.ComponentProps<typeof DrawerPrimitive.Content>) {
  return (
    <DrawerPortal data-slot="drawer-portal">
      <DrawerOverlay />
      <DrawerPrimitive.Content
        data-slot="drawer-content"
        className={cn(
          "group/drawer-content bg-background fixed z-50 flex h-auto flex-col",
          "data-[vaul-drawer-direction=top]:inset-x-0 data-[vaul-drawer-direction=top]:top-0 data-[vaul-drawer-direction=top]:mb-24 data-[vaul-drawer-direction=top]:max-h-[80vh] data-[vaul-drawer-direction=top]:rounded-b-lg data-[vaul-drawer-direction=top]:border-b",
          "data-[vaul-drawer-direction=bottom]:inset-x-0 data-[vaul-drawer-direction=bottom]:bottom-0 data-[vaul-drawer-direction=bottom]:mt-24 data-[vaul-drawer-direction=bottom]:max-h-[80vh] data-[vaul-drawer-direction=bottom]:rounded-t-lg data-[vaul-drawer-direction=bottom]:border-t",
          "data-[vaul-drawer-direction=right]:inset-y-0 data-[vaul-drawer-direction=right]:right-0 data-[vaul-drawer-direction=right]:w-3/4 data-[vaul-drawer-direction=right]:border-l data-[vaul-drawer-direction=right]:sm:max-w-sm",
          "data-[vaul-drawer-direction=left]:inset-y-0 data-[vaul-drawer-direction=left]:left-0 data-[vaul-drawer-direction=left]:w-3/4 data-[vaul-drawer-direction=left]:border-r data-[vaul-drawer-direction=left]:sm:max-w-sm",
          className,
        )}
        {...props}
      >
        <div className="bg-muted mx-auto mt-4 hidden h-2 w-[100px] shrink-0 rounded-full group-data-[vaul-drawer-direction=bottom]/drawer-content:block" />
        {children}
      </DrawerPrimitive.Content>
    </DrawerPortal>
  );
}

function DrawerHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="drawer-header"
      className={cn("flex flex-col gap-1.5 p-4", className)}
      {...props}
    />
  );
}

function DrawerFooter({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="drawer-footer"
      className={cn("mt-auto flex flex-col gap-2 p-4", className)}
      {...props}
    />
  );
}

function DrawerTitle({
  className,
  ...props
}: React.ComponentProps<typeof DrawerPrimitive.Title>) {
  return (
    <DrawerPrimitive.Title
      data-slot="drawer-title"
      className={cn("text-foreground font-semibold", className)}
      {...props}
    />
  );
}

function DrawerDescription({
  className,
  ...props
}: React.ComponentProps<typeof DrawerPrimitive.Description>) {
  return (
    <DrawerPrimitive.Description
      data-slot="drawer-description"
      className={cn("text-muted-foreground text-sm", className)}
      {...props}
    />
  );
}

export {
  Drawer,
  CustomSideDrawer,
  DrawerPortal,
  DrawerOverlay,
  DrawerTrigger,
  DrawerClose,
  DrawerContent,
  DrawerHeader,
  DrawerFooter,
  DrawerTitle,
  DrawerDescription,
};
