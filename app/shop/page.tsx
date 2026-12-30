import Store from "../store";
export const metadata = {
  title: "Collection · Luma Store",
  description:
    "Shop chairs, armchairs, tables and lighting by material, size and price.",
};
export default function Page() {
  return <Store initialRoute="shop" />;
}
