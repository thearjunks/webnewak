"use client";
import {createContext,useContext} from "react";
const Mode=createContext(false);
export const useHumanChat=()=>useContext(Mode);
export default function HumanChatMode({children}){return <Mode.Provider value={true}>{children}</Mode.Provider>;}
