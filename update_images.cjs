const { createClient } = require('@supabase/supabase-js');

const SUPABASE_URL = process.env.SUPABASE_URL || 'https://ygucvezfkdvmfmzgnajq.supabase.co';
const SUPABASE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

// Mapeamento: nome do item (como está no banco) => URL local servida pelo Vite
// As imagens ficam em /public/catalog/ e são servidas em http://localhost:8080/catalog/
const imageMap = {
  // === CADEIRAS ===
  'Cadeira Convencional de Plástico': '/catalog/cadeira-e-mesa-plastico.jpeg',
  'Cadeira Tiffany Branca': '/catalog/cadeira-tiffany.jpeg',

  // === CAPAS ===
  'Capa Branca de Oxford p/ Cadeira': '/catalog/capa-cadeira.jpeg',
  'Capa de Malha Branca p/ Cadeira s/ Braço': '/catalog/capa-cadeira.jpeg',
  'Capa Preta de Oxford p/ Cadeira': '/catalog/capa-cadeira.jpeg',

  // === MESAS ===
  'Mesa Quadrada de Plástico': '/catalog/mesa-quadrada-kit.jpeg',
  'Mesa Rústica Retangular': '/catalog/mesa-retangular.png',
  'Mesa Cavalete Retangular': '/catalog/mesa-retangular.png',
  'Tampo Redondo de Madeira 0,90cm de Diâmetro': '/catalog/mesa-redonda-tiffany.jpeg',
  'Tampo Redondo de Madeira 1,10mt Diâmetro': '/catalog/mesa-redonda-tiffany.jpeg',
  'Tampo Redondo de Madeira 1,60mt Diâmetro': '/catalog/kit-mesa-redonda.jpeg',
  'Tampo Redondo 1,60mt + 02 Base': '/catalog/kit-mesa-redonda.jpeg',
  'Tampo Redondo de Madeira 1,10 MT + Base': '/catalog/mesa-redonda-tiffany.jpeg',
  'Tampo Retangular de Madeira': '/catalog/mesa-retangular.png',

  // === TOALHAS QUADRADAS ===
  'Toalha Quadrada Azul Turqueza Oxford': '/catalog/toalha-quadrada-oxford.jpeg',
  'Toalha Quadrada Bege Brocado Dupla Face': '/catalog/toalha-quadrada-brocado.jpeg',
  'Toalha Quadrada Branca Cetim': '/catalog/toalha-quadrada-oxford.jpeg',
  'Toalha Quadrada Branca de Jacquard': '/catalog/toalha-quadrada-organza.jpeg',
  'Toalha Quadrada Branca Oxford': '/catalog/toalha-quadrada-oxford.jpeg',
  'Toalha Quadrada Branca Trabalhada Organza': '/catalog/toalha-quadrada-organza.jpeg',
  'Toalha Quadrada Dourado Brocado Dupla Face': '/catalog/toalha-quadrada-brocado.jpeg',
  'Toalha Quadrada Ganso Brocado Barra Azul': '/catalog/toalha-quadrada-brocado.jpeg',
  'Toalha Quadrada Girassol Brocado Barra Azul': '/catalog/toalha-quadrada-brocado.jpeg',

  // === TOALHAS REDONDAS ===
  'Toalha Redonda Branca de Jacquard': '/catalog/toalha-redonda-jacquard.jpeg',
  'Cobre Mancha Branco de Jacquard Redondo': '/catalog/toalha-redonda-jacquard.jpeg',
  'Cobre Mancha Bronce de Jacquard Redondo': '/catalog/toalha-redonda-jacquard.jpeg',

  // === SOUPLAT ===
  'Souplat Rústico': '/catalog/souplat-rustico.jpeg',
  'Souplat Arabesco Rosê Flor': '/catalog/souplat-arabesco-rose.jpeg',
  'Souplat Carvalho Ouro Fosco': '/catalog/souplat-carvalho-ouro.jpeg',

  // === TAÇA ===
  'Taça Diamond': '/catalog/taca-diamond.jpeg',
};

async function updateImages() {
  console.log('Buscando todos os itens do inventário...');
  const { data: items, error } = await supabase.from('inventory').select('id, item_name');
  if (error) { console.error('Erro ao buscar inventário:', error); return; }

  console.log(`Total de itens: ${items.length}`);
  let updated = 0;
  let skipped = 0;

  for (const item of items) {
    const imageUrl = imageMap[item.item_name];
    if (imageUrl) {
      const { error: updateError } = await supabase
        .from('inventory')
        .update({ image_url: imageUrl })
        .eq('id', item.id);
      
      if (updateError) {
        console.error(`ERRO ao atualizar "${item.item_name}":`, updateError.message);
      } else {
        console.log(`✅ ${item.item_name}`);
        updated++;
      }
    } else {
      skipped++;
    }
  }

  console.log(`\n=== Concluído! ===`);
  console.log(`Imagens adicionadas: ${updated}`);
  console.log(`Sem foto (deixados em branco): ${skipped}`);
}

updateImages();
