-- =====================================================================
-- DOM STYLE — Catálogo inicial (fotos da loja). Idempotente: pode rodar de novo.
-- Gerado a partir de supabase/catalog.json. Preços provisórios.
-- =====================================================================

insert into public.categories (slug, name, image_url, sort) values
  ('camisetas', 'Camisetas', '/images/products/categoria-camisetas-hd.jpg', 1),
  ('polos', 'Polos', '/images/products/categoria-polos-hd.jpg', 2),
  ('conjuntos', 'Conjuntos', '/images/products/categoria-conjuntos-hd.jpg', 3),
  ('bermudas', 'Bermudas', '/images/products/categoria-bermudas-hd.jpg', 4),
  ('tenis', 'Tênis', '/images/products/categoria-tenis-hd.jpg', 5),
  ('chinelos', 'Chinelos & Slides', '/images/products/categoria-chinelos-hd.jpg', 6),
  ('combos', 'Looks Completos', '/images/products/categoria-combos-hd.jpg', 7)
on conflict (slug) do update set name = excluded.name, image_url = excluded.image_url, sort = excluded.sort, active = true;

with c as (select id, slug from public.categories)
insert into public.products (slug, name, category_id, description, composition, combo_items, price_cents, compare_at_cents, badge, images, is_combo, active, featured, sort)
  select 'look-camiseta-off-white-bermuda-jeans-black', 'Look Camiseta Off-White + Bermuda Jeans Black', (select id from c where slug = 'combos'), 'Look completo e pronto para sair: camiseta off-white de caimento reto com a bermuda jeans black lavada com puídos. Acompanha slide preto e boné bege. Combinação limpa, que funciona do dia a dia ao rolê.', '', array['Camiseta off-white', 'Bermuda jeans black destroyed', 'Chinelo slide preto', 'Boné bege monograma']::text[], 53690, null::integer, 'COMBO', array['/images/products/look-camiseta-off-white-bermuda-jeans-black-hd.jpg']::text[], true, true, true, 1
  union all
  select 'conjunto-camisa-bermuda-texturizado-branco', 'Conjunto Camisa + Bermuda Texturizado Branco', (select id from c where slug = 'conjuntos'), 'Conjunto de camisa de botão com gola aberta e bermuda de cós com elástico, no mesmo tecido texturizado branco. Leve, fresco e elegante para os dias de calor.', '', '{}'::text[], 26890, null::integer, 'NOVO', array['/images/products/conjunto-camisa-bermuda-texturizado-branco-hd.jpg']::text[], false, true, true, 2
  union all
  select 'conjunto-polo-trico-bermuda-off-white', 'Conjunto Polo Tricô + Bermuda Off-White', (select id from c where slug = 'conjuntos'), 'Polo em tricô com gola sem botões e bermuda canelada no mesmo tom off-white. O conjunto que veste bem em qualquer ocasião.', '', '{}'::text[], 28290, null::integer, null::text, array['/images/products/conjunto-polo-trico-bermuda-off-white-hd.jpg']::text[], false, true, false, 3
  union all
  select 'camiseta-estampa-frontal-premium', 'Camiseta Estampa Frontal Premium', (select id from c where slug = 'camisetas'), 'Camiseta de malha encorpada com estampa frontal de destaque. Gola careca reforçada e caimento regular.', '', '{}'::text[], 14790, null::integer, null::text, array['/images/products/camiseta-estampa-frontal-premium-hd.jpg']::text[], false, true, false, 4
  union all
  select 'tenis-couro-assinatura-bordada', 'Tênis Couro Assinatura Bordada', (select id from c where slug = 'tenis'), 'Tênis de cano baixo com assinatura bordada na lateral, cadarço grosso e detalhe colorido no calcanhar. Sola branca de borracha.', '', '{}'::text[], 29890, null::integer, null::text, array['/images/products/tenis-couro-assinatura-bordada-hd.jpg']::text[], false, true, true, 5
  union all
  select 'look-polo-gola-contraste-calca-marinho', 'Look Polo Gola Contraste + Calça Marinho', (select id from c where slug = 'combos'), 'Polo branca com gola e punhos em contraste marinho, calça de sarja marinho e tênis branco com faixa tricolor. Look social-casual na medida.', '', array['Polo branca gola contraste', 'Calça sarja marinho', 'Tênis branco faixa tricolor']::text[], 40690, null::integer, 'COMBO', array['/images/products/look-polo-gola-contraste-calca-marinho-hd.jpg']::text[], true, true, false, 6
  union all
  select 'chinelo-slide-listra-verde-vermelha', 'Chinelo Slide Listra Verde e Vermelha', (select id from c where slug = 'chinelos'), 'Slide de tira larga com listra central verde e vermelha. Palmilha anatômica e solado antiderrapante.', '', '{}'::text[], 11190, null::integer, null::text, array['/images/products/chinelo-slide-listra-verde-vermelha-hd.jpg']::text[], false, true, false, 7
  union all
  select 'look-camiseta-monograma-jeans-black', 'Look Camiseta Monograma + Calça Jeans Black', (select id from c where slug = 'combos'), 'Camiseta branca com monograma degradê, calça jeans black com puídos, boné, shoulder bag e tênis preto. O look completo de quem não passa despercebido.', '', array['Camiseta branca monograma', 'Calça jeans black destroyed', 'Boné preto monograma', 'Shoulder bag', 'Tênis preto']::text[], 56190, null::integer, 'COMBO', array['/images/products/look-camiseta-monograma-jeans-black-hd.jpg']::text[], true, true, true, 8
  union all
  select 'polo-trico-gola-contraste', 'Polo Tricô Gola Contraste', (select id from c where slug = 'polos'), 'Polo em tricô com gola e punhos em cor contrastante. Textura macia e caimento ajustado, disponível em quatro cores.', '', '{}'::text[], 19590, null::integer, null::text, array['/images/products/polo-trico-gola-contraste-hd.jpg']::text[], false, true, true, 9
  union all
  select 'look-camisa-verde-calca-bege', 'Look Camisa Tricô Verde + Calça Bege', (select id from c where slug = 'combos'), 'Camisa de tricô verde militar com calça de sarja bege e tênis bege. Combinação em tons terrosos, sofisticada e confortável.', '', array['Camisa tricô verde militar', 'Calça sarja bege', 'Tênis bege']::text[], 53790, null::integer, 'COMBO', array['/images/products/look-camisa-verde-calca-bege-hd.jpg']::text[], true, true, false, 10
  union all
  select 'conjunto-camiseta-bermuda-grafite-rosa', 'Conjunto Camiseta + Bermuda Grafite Rosa', (select id from c where slug = 'conjuntos'), 'Conjunto streetwear de camiseta e bermuda de moletom cinza com estampa grafite rosa. Cordão contrastante na bermuda.', '', '{}'::text[], 28690, null::integer, 'NOVO', array['/images/products/conjunto-camiseta-bermuda-grafite-rosa-hd.jpg']::text[], false, true, true, 11
  union all
  select 'tenis-casual-tres-listras', 'Tênis Casual Três Listras', (select id from c where slug = 'tenis'), 'Tênis casual de cano baixo com três listras laterais e solado de borracha. Clássico que combina com tudo, em quatro cores.', '', '{}'::text[], 33390, null::integer, null::text, array['/images/products/tenis-casual-tres-listras-hd.jpg', '/images/products/tenis-casual-tres-listras-2-hd.jpg']::text[], false, true, true, 12
  union all
  select 'conjunto-camisa-bermuda-creme', 'Conjunto Camisa + Bermuda Creme', (select id from c where slug = 'conjuntos'), 'Conjunto de camisa de botão manga curta e bermuda com elástico em tecido texturizado creme. Visual de férias o ano inteiro.', '', '{}'::text[], 32990, null::integer, null::text, array['/images/products/conjunto-camisa-bermuda-creme-hd.jpg']::text[], false, true, false, 13
  union all
  select 'tenis-couro-faixa-tricolor', 'Tênis Couro Faixa Tricolor', (select id from c where slug = 'tenis'), 'Tênis de couro com faixa tricolor na lateral e solado colorido. Detalhes que aparecem a cada passo.', '', '{}'::text[], 42090, null::integer, null::text, array['/images/products/tenis-couro-faixa-tricolor-hd.jpg']::text[], false, true, false, 14
  union all
  select 'look-camiseta-marinho-calca-cinza', 'Look Camiseta Marinho + Calça Cinza', (select id from c where slug = 'combos'), 'Camiseta marinho com faixa no peito, calça de sarja cinza e tênis marinho. Look urbano e versátil.', '', array['Camiseta marinho faixa no peito', 'Calça sarja cinza', 'Tênis marinho']::text[], 55890, null::integer, 'COMBO', array['/images/products/look-camiseta-marinho-calca-cinza-hd.jpg']::text[], true, true, false, 15
  union all
  select 'polo-piquet-classica', 'Polo Piquet Clássica', (select id from c where slug = 'polos'), 'Polo em piquet com dois botões e bordado discreto no peito. A peça clássica que não pode faltar no guarda-roupa.', '', '{}'::text[], 17390, 22290, '22% OFF', array['/images/products/polo-piquet-classica-hd.jpg']::text[], false, true, false, 16
  union all
  select 'tenis-running-amortecido', 'Tênis Running Amortecido', (select id from c where slug = 'tenis'), 'Tênis de corrida com amortecimento aparente no solado e cabedal em tela respirável. Conforto para o dia inteiro.', '', '{}'::text[], 30390, null::integer, 'NOVO', array['/images/products/tenis-running-amortecido-hd.jpg']::text[], false, true, true, 17
  union all
  select 'look-camiseta-preta-monograma-jeans-claro', 'Look Camiseta Preta Monograma + Jeans Claro', (select id from c where slug = 'combos'), 'Camiseta preta com monograma tom sobre tom, calça jeans claro com puídos e tênis cinza. Contraste preto e claro que chama atenção.', '', array['Camiseta preta monograma', 'Calça jeans claro destroyed', 'Tênis cinza']::text[], 35590, null::integer, 'COMBO', array['/images/products/look-camiseta-preta-monograma-jeans-claro-hd.jpg']::text[], true, true, false, 18
  union all
  select 'conjunto-camisa-bermuda-branco-liso', 'Conjunto Camisa + Bermuda Branco Liso', (select id from c where slug = 'conjuntos'), 'Conjunto de camisa de botão e bermuda com elástico em tecido branco liso. Leve, minimalista e fácil de usar.', '', '{}'::text[], 22890, 27790, '18% OFF', array['/images/products/conjunto-camisa-bermuda-branco-liso-hd.jpg']::text[], false, true, false, 19
  union all
  select 'look-monograma-bege-preto', 'Look Monograma Bege + Preto', (select id from c where slug = 'combos'), 'Camiseta preta com recorte monograma bege, bermuda monograma no mesmo tom, slide preto e boné. Look marcante para quem gosta de estampa.', '', array['Camiseta preta recorte monograma', 'Bermuda monograma bege', 'Chinelo slide preto', 'Boné bege monograma']::text[], 58690, null::integer, 'COMBO', array['/images/products/look-monograma-bege-preto-hd.jpg']::text[], true, true, true, 20
  union all
  select 'tenis-couro-total-black', 'Tênis Couro Total Black', (select id from c where slug = 'tenis'), 'Tênis de couro todo preto, do cabedal ao solado. Discreto, resistente e fácil de combinar.', '', '{}'::text[], 34790, 41590, '16% OFF', array['/images/products/tenis-couro-total-black-hd.jpg']::text[], false, true, false, 21
  union all
  select 'bermuda-moletom-streetwear-estampada', 'Bermuda Moletom Streetwear Estampada', (select id from c where slug = 'bermudas'), 'Bermuda de moletom com estampas streetwear, cós com elástico e cordão. Conforto e atitude.', '', '{}'::text[], 14490, null::integer, null::text, array['/images/products/bermuda-moletom-streetwear-estampada-hd.jpg']::text[], false, true, false, 22
  union all
  select 'camiseta-premium-monograma', 'Camiseta Premium Monograma', (select id from c where slug = 'camisetas'), 'Camiseta de malha premium com detalhes em monograma. Acabamento caprichado e caimento regular.', '', '{}'::text[], 15790, null::integer, null::text, array['/images/products/camiseta-premium-monograma-hd.jpg']::text[], false, true, true, 23
  union all
  select 'look-camiseta-vermelha-jeans-black', 'Look Camiseta Vermelha + Calça Jeans Black', (select id from c where slug = 'combos'), 'Camiseta vermelha com bordado dourado, calça jeans black com puídos e tênis branco com faixa tricolor.', '', array['Camiseta vermelha bordado dourado', 'Calça jeans black destroyed', 'Tênis branco faixa tricolor']::text[], 36190, null::integer, 'COMBO', array['/images/products/look-camiseta-vermelha-jeans-black-hd.jpg']::text[], true, true, false, 24
  union all
  select 'conjunto-camisa-bermuda-preto', 'Conjunto Camisa + Bermuda Preto', (select id from c where slug = 'conjuntos'), 'Conjunto de camisa de botão e bermuda em tecido texturizado preto. Elegância all black para qualquer hora.', '', '{}'::text[], 23690, 28890, '18% OFF', array['/images/products/conjunto-camisa-bermuda-preto-hd.jpg']::text[], false, true, false, 25
  union all
  select 'camiseta-streetwear-estampada', 'Camiseta Streetwear Estampada', (select id from c where slug = 'camisetas'), 'Camiseta preta oversized com estampas streetwear coloridas. Cada peça com arte de impacto.', '', '{}'::text[], 14990, null::integer, 'NOVO', array['/images/products/camiseta-streetwear-estampada-hd.jpg']::text[], false, true, false, 26
  union all
  select 'look-basquete-preto', 'Look Basquete Preto', (select id from c where slug = 'combos'), 'Camiseta preta com estampa esportiva, bermuda estilo basquete com faixas brancas e slide preto. O look esportivo do drop.', '', array['Camiseta preta estampa esportiva', 'Bermuda basquete preta', 'Chinelo slide preto']::text[], 47790, null::integer, 'COMBO', array['/images/products/look-basquete-preto-hd.jpg']::text[], true, true, false, 27
  union all
  select 'tenis-branco-classico', 'Tênis Branco Clássico', (select id from c where slug = 'tenis'), 'Tênis branco de cano baixo em couro, com solado de borracha. O coringa que todo guarda-roupa precisa.', '', '{}'::text[], 31390, null::integer, null::text, array['/images/products/tenis-branco-classico-hd.jpg']::text[], false, true, false, 28
on conflict (slug) do update set name = excluded.name, category_id = excluded.category_id, description = excluded.description,
  composition = excluded.composition, combo_items = excluded.combo_items, price_cents = excluded.price_cents,
  compare_at_cents = excluded.compare_at_cents, badge = excluded.badge, images = excluded.images, is_combo = excluded.is_combo,
  active = true, featured = excluded.featured, sort = excluded.sort;

insert into public.product_variants (product_id, color, color_hex, size, stock, sort)
select p.id, v.color, v.color_hex, v.size, v.stock, v.sort from (values
  ('look-camiseta-off-white-bermuda-jeans-black', 'Off-White', '#EFEBE0', 'P', 10, 0),
  ('look-camiseta-off-white-bermuda-jeans-black', 'Off-White', '#EFEBE0', 'M', 10, 1),
  ('look-camiseta-off-white-bermuda-jeans-black', 'Off-White', '#EFEBE0', 'G', 10, 2),
  ('look-camiseta-off-white-bermuda-jeans-black', 'Off-White', '#EFEBE0', 'GG', 10, 3),
  ('conjunto-camisa-bermuda-texturizado-branco', 'Branco', '#F4F4F2', 'P', 10, 0),
  ('conjunto-camisa-bermuda-texturizado-branco', 'Branco', '#F4F4F2', 'M', 10, 1),
  ('conjunto-camisa-bermuda-texturizado-branco', 'Branco', '#F4F4F2', 'G', 10, 2),
  ('conjunto-camisa-bermuda-texturizado-branco', 'Branco', '#F4F4F2', 'GG', 10, 3),
  ('conjunto-polo-trico-bermuda-off-white', 'Off-White', '#EFEBE0', 'P', 10, 0),
  ('conjunto-polo-trico-bermuda-off-white', 'Off-White', '#EFEBE0', 'M', 10, 1),
  ('conjunto-polo-trico-bermuda-off-white', 'Off-White', '#EFEBE0', 'G', 10, 2),
  ('conjunto-polo-trico-bermuda-off-white', 'Off-White', '#EFEBE0', 'GG', 10, 3),
  ('camiseta-estampa-frontal-premium', 'Vermelho', '#B3232B', 'P', 10, 0),
  ('camiseta-estampa-frontal-premium', 'Vermelho', '#B3232B', 'M', 10, 1),
  ('camiseta-estampa-frontal-premium', 'Vermelho', '#B3232B', 'G', 10, 2),
  ('camiseta-estampa-frontal-premium', 'Vermelho', '#B3232B', 'GG', 10, 3),
  ('camiseta-estampa-frontal-premium', 'Branco', '#F4F4F2', 'P', 10, 10),
  ('camiseta-estampa-frontal-premium', 'Branco', '#F4F4F2', 'M', 10, 11),
  ('camiseta-estampa-frontal-premium', 'Branco', '#F4F4F2', 'G', 10, 12),
  ('camiseta-estampa-frontal-premium', 'Branco', '#F4F4F2', 'GG', 10, 13),
  ('tenis-couro-assinatura-bordada', 'Branco', '#F4F4F2', '38', 10, 0),
  ('tenis-couro-assinatura-bordada', 'Branco', '#F4F4F2', '39', 10, 1),
  ('tenis-couro-assinatura-bordada', 'Branco', '#F4F4F2', '40', 10, 2),
  ('tenis-couro-assinatura-bordada', 'Branco', '#F4F4F2', '41', 10, 3),
  ('tenis-couro-assinatura-bordada', 'Branco', '#F4F4F2', '42', 10, 4),
  ('tenis-couro-assinatura-bordada', 'Branco', '#F4F4F2', '43', 10, 5),
  ('tenis-couro-assinatura-bordada', 'Preto', '#0B0B0B', '38', 10, 10),
  ('tenis-couro-assinatura-bordada', 'Preto', '#0B0B0B', '39', 10, 11),
  ('tenis-couro-assinatura-bordada', 'Preto', '#0B0B0B', '40', 10, 12),
  ('tenis-couro-assinatura-bordada', 'Preto', '#0B0B0B', '41', 10, 13),
  ('tenis-couro-assinatura-bordada', 'Preto', '#0B0B0B', '42', 10, 14),
  ('tenis-couro-assinatura-bordada', 'Preto', '#0B0B0B', '43', 10, 15),
  ('look-polo-gola-contraste-calca-marinho', 'Branco', '#F4F4F2', 'P', 10, 0),
  ('look-polo-gola-contraste-calca-marinho', 'Branco', '#F4F4F2', 'M', 10, 1),
  ('look-polo-gola-contraste-calca-marinho', 'Branco', '#F4F4F2', 'G', 10, 2),
  ('look-polo-gola-contraste-calca-marinho', 'Branco', '#F4F4F2', 'GG', 10, 3),
  ('chinelo-slide-listra-verde-vermelha', 'Preto', '#0B0B0B', '37/38', 10, 0),
  ('chinelo-slide-listra-verde-vermelha', 'Preto', '#0B0B0B', '39/40', 10, 1),
  ('chinelo-slide-listra-verde-vermelha', 'Preto', '#0B0B0B', '41/42', 10, 2),
  ('chinelo-slide-listra-verde-vermelha', 'Preto', '#0B0B0B', '43/44', 10, 3),
  ('chinelo-slide-listra-verde-vermelha', 'Branco', '#F4F4F2', '37/38', 10, 10),
  ('chinelo-slide-listra-verde-vermelha', 'Branco', '#F4F4F2', '39/40', 10, 11),
  ('chinelo-slide-listra-verde-vermelha', 'Branco', '#F4F4F2', '41/42', 10, 12),
  ('chinelo-slide-listra-verde-vermelha', 'Branco', '#F4F4F2', '43/44', 10, 13),
  ('look-camiseta-monograma-jeans-black', 'Branco', '#F4F4F2', 'P', 10, 0),
  ('look-camiseta-monograma-jeans-black', 'Branco', '#F4F4F2', 'M', 10, 1),
  ('look-camiseta-monograma-jeans-black', 'Branco', '#F4F4F2', 'G', 10, 2),
  ('look-camiseta-monograma-jeans-black', 'Branco', '#F4F4F2', 'GG', 10, 3),
  ('polo-trico-gola-contraste', 'Bordô', '#6E1F2A', 'P', 10, 0),
  ('polo-trico-gola-contraste', 'Bordô', '#6E1F2A', 'M', 10, 1),
  ('polo-trico-gola-contraste', 'Bordô', '#6E1F2A', 'G', 10, 2),
  ('polo-trico-gola-contraste', 'Bordô', '#6E1F2A', 'GG', 10, 3),
  ('polo-trico-gola-contraste', 'Verde Militar', '#55613F', 'P', 10, 10),
  ('polo-trico-gola-contraste', 'Verde Militar', '#55613F', 'M', 10, 11),
  ('polo-trico-gola-contraste', 'Verde Militar', '#55613F', 'G', 10, 12),
  ('polo-trico-gola-contraste', 'Verde Militar', '#55613F', 'GG', 10, 13),
  ('polo-trico-gola-contraste', 'Off-White', '#EFEBE0', 'P', 10, 20),
  ('polo-trico-gola-contraste', 'Off-White', '#EFEBE0', 'M', 10, 21),
  ('polo-trico-gola-contraste', 'Off-White', '#EFEBE0', 'G', 10, 22),
  ('polo-trico-gola-contraste', 'Off-White', '#EFEBE0', 'GG', 10, 23),
  ('polo-trico-gola-contraste', 'Preto', '#0B0B0B', 'P', 10, 30),
  ('polo-trico-gola-contraste', 'Preto', '#0B0B0B', 'M', 10, 31),
  ('polo-trico-gola-contraste', 'Preto', '#0B0B0B', 'G', 10, 32),
  ('polo-trico-gola-contraste', 'Preto', '#0B0B0B', 'GG', 10, 33),
  ('look-camisa-verde-calca-bege', 'Verde Militar', '#55613F', '38', 10, 0),
  ('look-camisa-verde-calca-bege', 'Verde Militar', '#55613F', '40', 10, 1),
  ('look-camisa-verde-calca-bege', 'Verde Militar', '#55613F', '42', 10, 2),
  ('look-camisa-verde-calca-bege', 'Verde Militar', '#55613F', '44', 10, 3),
  ('look-camisa-verde-calca-bege', 'Verde Militar', '#55613F', '46', 10, 4),
  ('conjunto-camiseta-bermuda-grafite-rosa', 'Cinza', '#9A9A98', 'P', 10, 0),
  ('conjunto-camiseta-bermuda-grafite-rosa', 'Cinza', '#9A9A98', 'M', 10, 1),
  ('conjunto-camiseta-bermuda-grafite-rosa', 'Cinza', '#9A9A98', 'G', 10, 2),
  ('conjunto-camiseta-bermuda-grafite-rosa', 'Cinza', '#9A9A98', 'GG', 10, 3),
  ('tenis-casual-tres-listras', 'Preto', '#0B0B0B', '38', 10, 0),
  ('tenis-casual-tres-listras', 'Preto', '#0B0B0B', '39', 10, 1),
  ('tenis-casual-tres-listras', 'Preto', '#0B0B0B', '40', 10, 2),
  ('tenis-casual-tres-listras', 'Preto', '#0B0B0B', '41', 10, 3),
  ('tenis-casual-tres-listras', 'Preto', '#0B0B0B', '42', 10, 4),
  ('tenis-casual-tres-listras', 'Preto', '#0B0B0B', '43', 10, 5),
  ('tenis-casual-tres-listras', 'Cinza', '#9A9A98', '38', 10, 10),
  ('tenis-casual-tres-listras', 'Cinza', '#9A9A98', '39', 10, 11),
  ('tenis-casual-tres-listras', 'Cinza', '#9A9A98', '40', 10, 12),
  ('tenis-casual-tres-listras', 'Cinza', '#9A9A98', '41', 10, 13),
  ('tenis-casual-tres-listras', 'Cinza', '#9A9A98', '42', 10, 14),
  ('tenis-casual-tres-listras', 'Cinza', '#9A9A98', '43', 10, 15),
  ('tenis-casual-tres-listras', 'Branco', '#F4F4F2', '38', 10, 20),
  ('tenis-casual-tres-listras', 'Branco', '#F4F4F2', '39', 10, 21),
  ('tenis-casual-tres-listras', 'Branco', '#F4F4F2', '40', 10, 22),
  ('tenis-casual-tres-listras', 'Branco', '#F4F4F2', '41', 10, 23),
  ('tenis-casual-tres-listras', 'Branco', '#F4F4F2', '42', 10, 24),
  ('tenis-casual-tres-listras', 'Branco', '#F4F4F2', '43', 10, 25),
  ('tenis-casual-tres-listras', 'Marinho', '#1C2740', '38', 10, 30),
  ('tenis-casual-tres-listras', 'Marinho', '#1C2740', '39', 10, 31),
  ('tenis-casual-tres-listras', 'Marinho', '#1C2740', '40', 10, 32),
  ('tenis-casual-tres-listras', 'Marinho', '#1C2740', '41', 10, 33),
  ('tenis-casual-tres-listras', 'Marinho', '#1C2740', '42', 10, 34),
  ('tenis-casual-tres-listras', 'Marinho', '#1C2740', '43', 10, 35),
  ('conjunto-camisa-bermuda-creme', 'Creme', '#EDE6D6', 'P', 10, 0),
  ('conjunto-camisa-bermuda-creme', 'Creme', '#EDE6D6', 'M', 10, 1),
  ('conjunto-camisa-bermuda-creme', 'Creme', '#EDE6D6', 'G', 10, 2),
  ('conjunto-camisa-bermuda-creme', 'Creme', '#EDE6D6', 'GG', 10, 3),
  ('tenis-couro-faixa-tricolor', 'Marinho', '#1C2740', '38', 10, 0),
  ('tenis-couro-faixa-tricolor', 'Marinho', '#1C2740', '39', 10, 1),
  ('tenis-couro-faixa-tricolor', 'Marinho', '#1C2740', '40', 10, 2),
  ('tenis-couro-faixa-tricolor', 'Marinho', '#1C2740', '41', 10, 3),
  ('tenis-couro-faixa-tricolor', 'Marinho', '#1C2740', '42', 10, 4),
  ('tenis-couro-faixa-tricolor', 'Marinho', '#1C2740', '43', 10, 5),
  ('tenis-couro-faixa-tricolor', 'Preto', '#0B0B0B', '38', 10, 10),
  ('tenis-couro-faixa-tricolor', 'Preto', '#0B0B0B', '39', 10, 11),
  ('tenis-couro-faixa-tricolor', 'Preto', '#0B0B0B', '40', 10, 12),
  ('tenis-couro-faixa-tricolor', 'Preto', '#0B0B0B', '41', 10, 13),
  ('tenis-couro-faixa-tricolor', 'Preto', '#0B0B0B', '42', 10, 14),
  ('tenis-couro-faixa-tricolor', 'Preto', '#0B0B0B', '43', 10, 15),
  ('tenis-couro-faixa-tricolor', 'Branco', '#F4F4F2', '38', 10, 20),
  ('tenis-couro-faixa-tricolor', 'Branco', '#F4F4F2', '39', 10, 21),
  ('tenis-couro-faixa-tricolor', 'Branco', '#F4F4F2', '40', 10, 22),
  ('tenis-couro-faixa-tricolor', 'Branco', '#F4F4F2', '41', 10, 23),
  ('tenis-couro-faixa-tricolor', 'Branco', '#F4F4F2', '42', 10, 24),
  ('tenis-couro-faixa-tricolor', 'Branco', '#F4F4F2', '43', 10, 25),
  ('look-camiseta-marinho-calca-cinza', 'Marinho', '#1C2740', '38', 10, 0),
  ('look-camiseta-marinho-calca-cinza', 'Marinho', '#1C2740', '40', 10, 1),
  ('look-camiseta-marinho-calca-cinza', 'Marinho', '#1C2740', '42', 10, 2),
  ('look-camiseta-marinho-calca-cinza', 'Marinho', '#1C2740', '44', 10, 3),
  ('look-camiseta-marinho-calca-cinza', 'Marinho', '#1C2740', '46', 10, 4),
  ('polo-piquet-classica', 'Vermelho', '#B3232B', 'P', 10, 0),
  ('polo-piquet-classica', 'Vermelho', '#B3232B', 'M', 10, 1),
  ('polo-piquet-classica', 'Vermelho', '#B3232B', 'G', 10, 2),
  ('polo-piquet-classica', 'Vermelho', '#B3232B', 'GG', 10, 3),
  ('polo-piquet-classica', 'Preto', '#0B0B0B', 'P', 10, 10),
  ('polo-piquet-classica', 'Preto', '#0B0B0B', 'M', 10, 11),
  ('polo-piquet-classica', 'Preto', '#0B0B0B', 'G', 10, 12),
  ('polo-piquet-classica', 'Preto', '#0B0B0B', 'GG', 10, 13),
  ('polo-piquet-classica', 'Azul-Claro', '#C9D6E3', 'P', 10, 20),
  ('polo-piquet-classica', 'Azul-Claro', '#C9D6E3', 'M', 10, 21),
  ('polo-piquet-classica', 'Azul-Claro', '#C9D6E3', 'G', 10, 22),
  ('polo-piquet-classica', 'Azul-Claro', '#C9D6E3', 'GG', 10, 23),
  ('tenis-running-amortecido', 'Verde Militar', '#55613F', '38', 10, 0),
  ('tenis-running-amortecido', 'Verde Militar', '#55613F', '39', 10, 1),
  ('tenis-running-amortecido', 'Verde Militar', '#55613F', '40', 10, 2),
  ('tenis-running-amortecido', 'Verde Militar', '#55613F', '41', 10, 3),
  ('tenis-running-amortecido', 'Verde Militar', '#55613F', '42', 10, 4),
  ('tenis-running-amortecido', 'Verde Militar', '#55613F', '43', 10, 5),
  ('tenis-running-amortecido', 'Roxo', '#5B3F8C', '38', 10, 10),
  ('tenis-running-amortecido', 'Roxo', '#5B3F8C', '39', 10, 11),
  ('tenis-running-amortecido', 'Roxo', '#5B3F8C', '40', 10, 12),
  ('tenis-running-amortecido', 'Roxo', '#5B3F8C', '41', 10, 13),
  ('tenis-running-amortecido', 'Roxo', '#5B3F8C', '42', 10, 14),
  ('tenis-running-amortecido', 'Roxo', '#5B3F8C', '43', 10, 15),
  ('tenis-running-amortecido', 'Branco', '#F4F4F2', '38', 10, 20),
  ('tenis-running-amortecido', 'Branco', '#F4F4F2', '39', 10, 21),
  ('tenis-running-amortecido', 'Branco', '#F4F4F2', '40', 10, 22),
  ('tenis-running-amortecido', 'Branco', '#F4F4F2', '41', 10, 23),
  ('tenis-running-amortecido', 'Branco', '#F4F4F2', '42', 10, 24),
  ('tenis-running-amortecido', 'Branco', '#F4F4F2', '43', 10, 25),
  ('tenis-running-amortecido', 'Azul', '#2F55B4', '38', 10, 30),
  ('tenis-running-amortecido', 'Azul', '#2F55B4', '39', 10, 31),
  ('tenis-running-amortecido', 'Azul', '#2F55B4', '40', 10, 32),
  ('tenis-running-amortecido', 'Azul', '#2F55B4', '41', 10, 33),
  ('tenis-running-amortecido', 'Azul', '#2F55B4', '42', 10, 34),
  ('tenis-running-amortecido', 'Azul', '#2F55B4', '43', 10, 35),
  ('tenis-running-amortecido', 'Cinza', '#9A9A98', '38', 10, 40),
  ('tenis-running-amortecido', 'Cinza', '#9A9A98', '39', 10, 41),
  ('tenis-running-amortecido', 'Cinza', '#9A9A98', '40', 10, 42),
  ('tenis-running-amortecido', 'Cinza', '#9A9A98', '41', 10, 43),
  ('tenis-running-amortecido', 'Cinza', '#9A9A98', '42', 10, 44),
  ('tenis-running-amortecido', 'Cinza', '#9A9A98', '43', 10, 45),
  ('look-camiseta-preta-monograma-jeans-claro', 'Preto', '#0B0B0B', '38', 10, 0),
  ('look-camiseta-preta-monograma-jeans-claro', 'Preto', '#0B0B0B', '40', 10, 1),
  ('look-camiseta-preta-monograma-jeans-claro', 'Preto', '#0B0B0B', '42', 10, 2),
  ('look-camiseta-preta-monograma-jeans-claro', 'Preto', '#0B0B0B', '44', 10, 3),
  ('look-camiseta-preta-monograma-jeans-claro', 'Preto', '#0B0B0B', '46', 10, 4),
  ('conjunto-camisa-bermuda-branco-liso', 'Branco', '#F4F4F2', 'P', 10, 0),
  ('conjunto-camisa-bermuda-branco-liso', 'Branco', '#F4F4F2', 'M', 10, 1),
  ('conjunto-camisa-bermuda-branco-liso', 'Branco', '#F4F4F2', 'G', 10, 2),
  ('conjunto-camisa-bermuda-branco-liso', 'Branco', '#F4F4F2', 'GG', 10, 3),
  ('look-monograma-bege-preto', 'Preto', '#0B0B0B', 'P', 10, 0),
  ('look-monograma-bege-preto', 'Preto', '#0B0B0B', 'M', 10, 1),
  ('look-monograma-bege-preto', 'Preto', '#0B0B0B', 'G', 10, 2),
  ('look-monograma-bege-preto', 'Preto', '#0B0B0B', 'GG', 10, 3),
  ('tenis-couro-total-black', 'Preto', '#0B0B0B', '38', 10, 0),
  ('tenis-couro-total-black', 'Preto', '#0B0B0B', '39', 10, 1),
  ('tenis-couro-total-black', 'Preto', '#0B0B0B', '40', 10, 2),
  ('tenis-couro-total-black', 'Preto', '#0B0B0B', '41', 10, 3),
  ('tenis-couro-total-black', 'Preto', '#0B0B0B', '42', 10, 4),
  ('tenis-couro-total-black', 'Preto', '#0B0B0B', '43', 10, 5),
  ('bermuda-moletom-streetwear-estampada', 'Preto', '#0B0B0B', 'P', 10, 0),
  ('bermuda-moletom-streetwear-estampada', 'Preto', '#0B0B0B', 'M', 10, 1),
  ('bermuda-moletom-streetwear-estampada', 'Preto', '#0B0B0B', 'G', 10, 2),
  ('bermuda-moletom-streetwear-estampada', 'Preto', '#0B0B0B', 'GG', 10, 3),
  ('bermuda-moletom-streetwear-estampada', 'Cinza', '#9A9A98', 'P', 10, 10),
  ('bermuda-moletom-streetwear-estampada', 'Cinza', '#9A9A98', 'M', 10, 11),
  ('bermuda-moletom-streetwear-estampada', 'Cinza', '#9A9A98', 'G', 10, 12),
  ('bermuda-moletom-streetwear-estampada', 'Cinza', '#9A9A98', 'GG', 10, 13),
  ('camiseta-premium-monograma', 'Preto', '#0B0B0B', 'P', 10, 0),
  ('camiseta-premium-monograma', 'Preto', '#0B0B0B', 'M', 10, 1),
  ('camiseta-premium-monograma', 'Preto', '#0B0B0B', 'G', 10, 2),
  ('camiseta-premium-monograma', 'Preto', '#0B0B0B', 'GG', 10, 3),
  ('camiseta-premium-monograma', 'Branco', '#F4F4F2', 'P', 10, 10),
  ('camiseta-premium-monograma', 'Branco', '#F4F4F2', 'M', 10, 11),
  ('camiseta-premium-monograma', 'Branco', '#F4F4F2', 'G', 10, 12),
  ('camiseta-premium-monograma', 'Branco', '#F4F4F2', 'GG', 10, 13),
  ('look-camiseta-vermelha-jeans-black', 'Vermelho', '#B3232B', '38', 10, 0),
  ('look-camiseta-vermelha-jeans-black', 'Vermelho', '#B3232B', '40', 10, 1),
  ('look-camiseta-vermelha-jeans-black', 'Vermelho', '#B3232B', '42', 10, 2),
  ('look-camiseta-vermelha-jeans-black', 'Vermelho', '#B3232B', '44', 10, 3),
  ('look-camiseta-vermelha-jeans-black', 'Vermelho', '#B3232B', '46', 10, 4),
  ('conjunto-camisa-bermuda-preto', 'Preto', '#0B0B0B', 'P', 10, 0),
  ('conjunto-camisa-bermuda-preto', 'Preto', '#0B0B0B', 'M', 10, 1),
  ('conjunto-camisa-bermuda-preto', 'Preto', '#0B0B0B', 'G', 10, 2),
  ('conjunto-camisa-bermuda-preto', 'Preto', '#0B0B0B', 'GG', 10, 3),
  ('camiseta-streetwear-estampada', 'Preto', '#0B0B0B', 'P', 10, 0),
  ('camiseta-streetwear-estampada', 'Preto', '#0B0B0B', 'M', 10, 1),
  ('camiseta-streetwear-estampada', 'Preto', '#0B0B0B', 'G', 10, 2),
  ('camiseta-streetwear-estampada', 'Preto', '#0B0B0B', 'GG', 10, 3),
  ('look-basquete-preto', 'Preto', '#0B0B0B', 'P', 10, 0),
  ('look-basquete-preto', 'Preto', '#0B0B0B', 'M', 10, 1),
  ('look-basquete-preto', 'Preto', '#0B0B0B', 'G', 10, 2),
  ('look-basquete-preto', 'Preto', '#0B0B0B', 'GG', 10, 3),
  ('tenis-branco-classico', 'Branco', '#F4F4F2', '38', 10, 0),
  ('tenis-branco-classico', 'Branco', '#F4F4F2', '39', 10, 1),
  ('tenis-branco-classico', 'Branco', '#F4F4F2', '40', 10, 2),
  ('tenis-branco-classico', 'Branco', '#F4F4F2', '41', 10, 3),
  ('tenis-branco-classico', 'Branco', '#F4F4F2', '42', 10, 4),
  ('tenis-branco-classico', 'Branco', '#F4F4F2', '43', 10, 5)
) as v(slug, color, color_hex, size, stock, sort) join public.products p on p.slug = v.slug
on conflict (product_id, color, size) do nothing;

notify pgrst, 'reload schema';
