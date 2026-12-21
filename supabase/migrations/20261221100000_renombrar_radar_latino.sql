-- Cambio de nombre de la plataforma: Vecino pasa a llamarse Radar Latino
update public.plans set name = 'RADAR LATINO PRO' where code = 'pro' and name = 'VECINO PRO';
update public.plans set name = 'RADAR LATINO PLUS' where code = 'plus' and name = 'VECINO PLUS';
