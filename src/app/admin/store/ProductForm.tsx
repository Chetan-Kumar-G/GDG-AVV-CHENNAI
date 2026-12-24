"use client";

import { useActionState } from "react";
import { saveProduct } from "@/app/actions/swag";
import { Field, FormMessage, SubmitButton, TextArea } from "@/components/portal/ui";
import { keepValues } from "@/lib/keep-values";

type Product = { id: string; name: string; description: string; imageUrl: string; price: number; memberPrice?: number; sizes: string; stock: number | null; active: boolean };

export default function ProductForm({ product }: { product?: Product }) {
  const [state, action] = useActionState(saveProduct.bind(null, product?.id ?? null), {});
  const e = state.fieldErrors ?? {};
  return (
    <form action={action} onReset={keepValues} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Item name" name="name" defaultValue={product?.name} required error={e.name} placeholder="Club T-shirt" />
        <Field label="Price (₹)" name="price" type="number" min={1} defaultValue={product?.price} required error={e.price} />
        <Field label="Member price (₹)" name="memberPrice" type="number" min={0} defaultValue={product?.memberPrice || ""} hint="Optional" error={e.memberPrice} />
      </div>
      <TextArea label="Description" name="description" rows={2} maxLength={500} defaultValue={product?.description} error={e.description} />
      <Field label="Image URL" name="imageUrl" type="url" defaultValue={product?.imageUrl} placeholder="https://…" error={e.imageUrl} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Sizes and stock" name="sizes" defaultValue={product?.sizes} placeholder="S:10, M:15, L:5" hint="Leave empty if the item has no sizes" error={e.sizes} />
        <Field label="Stock (no sizes)" name="stock" type="number" min={0} defaultValue={product?.stock ?? ""} hint="Empty means no limit" error={e.stock} />
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="active" defaultChecked={product?.active ?? true} /> Show in the store
      </label>
      <FormMessage state={state} />
      <SubmitButton pending="Saving…">{product ? "Save item" : "Add item"}</SubmitButton>
    </form>
  );
}
