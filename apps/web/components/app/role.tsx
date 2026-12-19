"use client";
import { createContext, useContext } from "react";
import type { Role } from "@/lib/nav";

/** The role the app is being viewed as (the Shell owns it). Screens use it to offer each role its own actions. */
export const RoleContext = createContext<Role>("owner");
export const useRole = () => useContext(RoleContext);
