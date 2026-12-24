DROP FUNCTION IF EXISTS public.admin_purge_orders(uuid[]);

-- Admins change status / test flag / recycle-bin state from the admin panel (RLS "Admins update orders" limits rows to admins).
GRANT UPDATE (status, is_test, deleted_at) ON public.orders TO authenticated;

-- Permanent delete: admins only, and only for orders already in the recycle bin. Items and return requests cascade.
GRANT DELETE ON public.orders TO authenticated;
DROP POLICY IF EXISTS "Admins permanently delete binned orders" ON public.orders;
CREATE POLICY "Admins permanently delete binned orders" ON public.orders FOR DELETE TO authenticated
  USING (public.has_role(auth.uid(), 'admin') AND deleted_at IS NOT NULL);