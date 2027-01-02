"use client";

import { createContext, useCallback, useContext, useMemo, useState, useSyncExternalStore, type ReactNode } from "react";

export type BouquetSelection = { flowerId: string; quantity: number };
export type CustomerDetails = { name: string; phone: string; email: string; address: string };
export type GiftDetails = { isGift: boolean; recipientName: string; recipientPhone: string };
export type BouquetState = {
  items: BouquetSelection[];
  budgetMinor: number | null;
  wrappingId: string | null;
  cardMessage: string;
  zoneId: string;
  deliveryDate: string;
  slotId: string;
  details: CustomerDetails | null;
  gift: GiftDetails;
};
type SavedCart = Pick<BouquetState, "items" | "budgetMinor" | "wrappingId" | "zoneId" | "deliveryDate" | "slotId">;
type BouquetStoreValue = {
  state: BouquetState;
  hydrated: boolean;
  setQuantity: (flowerId: string, quantity: number) => void;
  setItems: (items: BouquetSelection[]) => void;
  setBudget: (budgetMinor: number | null) => void;
  setWrapping: (id: string | null) => void;
  setCardMessage: (message: string) => void;
  setDelivery: (values: Partial<Pick<BouquetState, "zoneId" | "deliveryDate" | "slotId">>) => void;
  setDetails: (details: CustomerDetails) => void;
  setGift: (gift: GiftDetails) => void;
  clearCart: () => void;
  clearOrder: () => void;
};

const emptySavedCart: SavedCart = { items: [], budgetMinor: null, wrappingId: null, zoneId: "", deliveryDate: "", slotId: "" };
const emptyGift: GiftDetails = { isGift: false, recipientName: "", recipientPhone: "" };
const emptyVolatileState = { cardMessage: "", details: null as CustomerDetails | null, gift: emptyGift };
const StoreContext = createContext<BouquetStoreValue | null>(null);
const CART_STORAGE_KEY = "bouquet-builder-cart-v1";
const CART_EVENT = "bouquet-builder-cart-change";

function subscribeCart(callback: () => void) {
  window.addEventListener(CART_EVENT, callback);
  window.addEventListener("storage", callback);
  return () => { window.removeEventListener(CART_EVENT, callback); window.removeEventListener("storage", callback); };
}
function getCartSnapshot() { return window.localStorage.getItem(CART_STORAGE_KEY) ?? "null"; }
function getServerCartSnapshot() { return "null"; }
function subscribeHydration() { return () => {}; }
function getHydratedSnapshot() { return true; }
function getServerHydratedSnapshot() { return false; }

function updateSavedCart(update: (current: SavedCart) => SavedCart) {
  let current = emptySavedCart;
  try {
    const raw = window.localStorage.getItem(CART_STORAGE_KEY);
    if (raw) current = { ...emptySavedCart, ...JSON.parse(raw) as Partial<SavedCart> };
  } catch { window.localStorage.removeItem(CART_STORAGE_KEY); }
  window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(update(current)));
  window.dispatchEvent(new Event(CART_EVENT));
}

function parseSavedCart(snapshot: string): SavedCart {
  try {
    const parsed = JSON.parse(snapshot) as Partial<SavedCart> | null;
    return {
      items: Array.isArray(parsed?.items) ? parsed.items.filter((item) => typeof item.flowerId === "string" && Number.isInteger(item.quantity) && item.quantity > 0 && item.quantity <= 50) : [],
      budgetMinor: typeof parsed?.budgetMinor === "number" && parsed.budgetMinor > 0 ? parsed.budgetMinor : null,
      wrappingId: typeof parsed?.wrappingId === "string" ? parsed.wrappingId : null,
      zoneId: typeof parsed?.zoneId === "string" ? parsed.zoneId : "",
      deliveryDate: typeof parsed?.deliveryDate === "string" ? parsed.deliveryDate : "",
      slotId: typeof parsed?.slotId === "string" ? parsed.slotId : "",
    };
  } catch { return emptySavedCart; }
}

export function BouquetStoreProvider({ children }: { children: ReactNode }) {
  const snapshot = useSyncExternalStore(subscribeCart, getCartSnapshot, getServerCartSnapshot);
  const hydrated = useSyncExternalStore(subscribeHydration, getHydratedSnapshot, getServerHydratedSnapshot);
  const savedCart = useMemo(() => parseSavedCart(snapshot), [snapshot]);
  const [volatile, setVolatile] = useState(emptyVolatileState);
  const state = useMemo<BouquetState>(() => ({ ...savedCart, ...volatile }), [savedCart, volatile]);

  const setQuantity = useCallback((flowerId: string, quantity: number) => updateSavedCart((current) => {
    const items = current.items.filter((item) => item.flowerId !== flowerId);
    if (quantity > 0) items.push({ flowerId, quantity: Math.min(50, quantity) });
    return { ...current, items };
  }), []);
  const setItems = useCallback((items: BouquetSelection[]) => updateSavedCart((current) => ({ ...current, items })), []);
  const setBudget = useCallback((budgetMinor: number | null) => updateSavedCart((current) => ({ ...current, budgetMinor })), []);
  const setWrapping = useCallback((wrappingId: string | null) => updateSavedCart((current) => ({ ...current, wrappingId })), []);
  const setCardMessage = useCallback((cardMessage: string) => setVolatile((current) => ({ ...current, cardMessage })), []);
  const setDelivery = useCallback((values: Partial<Pick<BouquetState, "zoneId" | "deliveryDate" | "slotId">>) => updateSavedCart((current) => ({ ...current, ...values })), []);
  const setDetails = useCallback((details: CustomerDetails) => setVolatile((current) => ({ ...current, details })), []);
  const setGift = useCallback((gift: GiftDetails) => setVolatile((current) => ({ ...current, gift })), []);
  const clearCart = useCallback(() => {
    updateSavedCart(() => emptySavedCart);
    setVolatile(emptyVolatileState);
    window.sessionStorage.removeItem("bouquet-builder-checkout-attempt-v1");
  }, []);
  const clearOrder = useCallback(() => {
    clearCart();
    window.sessionStorage.removeItem("bouquet-builder-last-order-v1");
  }, [clearCart]);
  const value = useMemo(() => ({ state, hydrated, setQuantity, setItems, setBudget, setWrapping, setCardMessage, setDelivery, setDetails, setGift, clearCart, clearOrder }),
    [state, hydrated, setQuantity, setItems, setBudget, setWrapping, setCardMessage, setDelivery, setDetails, setGift, clearCart, clearOrder]);
  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useBouquetStore() {
  const value = useContext(StoreContext);
  if (!value) throw new Error("useBouquetStore must be used inside BouquetStoreProvider");
  return value;
}
