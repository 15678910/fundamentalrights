/** GoatCounter의 count.js가 읽는 이름과 값이다. 바꾸면 제외가 작동하지 않는다. */
const KEY = "skipgc";
const ON = "t";

export const isSelfExcluded = (store: Pick<Storage, "getItem">) => store.getItem(KEY) === ON;

export function setSelfExcluded(store: Pick<Storage, "setItem" | "removeItem">, excluded: boolean) {
  if (excluded) store.setItem(KEY, ON);
  else store.removeItem(KEY);
}
