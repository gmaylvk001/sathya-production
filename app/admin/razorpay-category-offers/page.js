"use client";

import AdminPageShell from "../components/AdminPageShell";
import RazorpayCategoryOffersManager from "../components/razorpay-category-offers/RazorpayCategoryOffersManager";

export default function RazorpayCategoryOffersPage() {
  return (
    <AdminPageShell>
      <RazorpayCategoryOffersManager />
    </AdminPageShell>
  );
}
