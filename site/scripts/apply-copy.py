# Fase A1 — textos (a marca era PATA 26; depois virou TIU 26 com uma troca direta no index.html)
# Fase 1 — textos do PATA 26 (petshop + clínica veterinária) no lugar dos textos da Two26.
# Cada par (antigo, novo) precisa existir no index.html; se algum não for encontrado, o script para
# sem gravar nada. Rodar uma única vez sobre o HTML do clone: python scripts/apply-copy.py
import re
import sys

PATH = "index.html"
html = open(PATH, encoding="utf-8").read()

PAIRS = [
    # <head>
    ('<html lang="en"', '<html lang="pt-BR"'),
    ("<title>Two26 Studio — clone (estudo)</title>", "<title>PATA 26 — Petshop &amp; Clínica Veterinária</title>"),

    # Menu
    (">Monday–Friday 10:00 – 17:00<", ">Seg a sáb 8:00 – 20:00<"),
    (">Work</", ">Produtos</"),
    (">About us</", ">Sobre nós</"),
    ('href="/work"', 'href="#produtos"'),
    ('href="/about"', 'href="#sobre"'),

    # Overlay de contato
    (">Close<", ">Fechar<"),
    ('<h2 class="contact-heading">want to</h2>', '<h2 class="contact-heading">bora</h2>'),
    ('<h2 class="contact-heading">start</h2>', '<h2 class="contact-heading">cuidar</h2>'),
    ('<h2 class="contact-heading right">a new</h2>', '<h2 class="contact-heading right">do seu</h2>'),
    ('<h2 class="contact-heading left">project?</h2>', '<h2 class="contact-heading left">pet?</h2>'),
    (">or just say hello!<", ">ou só manda um oi!<"),
    (">Inquiries &amp; Commissions<", ">Consultas &amp; agendamentos<"),
    (">Job Applications<", ">Banho &amp; tosa<"),
    ("mailto:bogdan@two26.studio?subject=Inquiries%20%26%20commissions", "mailto:agenda@pata26.com.br?subject=Agendamento"),
    ("mailto:diana@two26.studio?subject=Inquiries%20%26%20commissions", "mailto:banho@pata26.com.br?subject=Banho%20e%20tosa"),
    ("mailto:bogdan@two26.studio?subject=Hey%20Two26!", "mailto:ola@pata26.com.br?subject=Oi%20PATA%2026!"),
    (">bogdan@two26.studio<", ">agenda@pata26.com.br<"),
    (">diana@two26.studio<", ">banho@pata26.com.br<"),

    # Hero
    (">Independent studio<", ">Petshop de bairro<"),
    (">LOOKING SUSPICIOUSLY GOOD<", ">FOFURA BEM CUIDADA<"),
    (">Branding &amp; design<", ">Clínica &amp; banho<"),
    (">No funny business<", ">Carinho levado a sério<"),
    ("LET’S MAKE IT MAKE SENSE &nbsp;•&nbsp; GOOD LOOKS INCLUDED &nbsp;•&nbsp;",
     "BANHO, TOSA E CAFUNÉ &nbsp;•&nbsp; VETERINÁRIO DE CONFIANÇA &nbsp;•&nbsp;"),

    # Sobre
    (">Professional overthinkers<", ">Apaixonados por focinho<"),
    (">Nerding out on design<", ">Nerds de veterinária<"),
    (">Allergic to generic<", ">Alérgicos a genérico<"),

    # Produtos (era Projetos)
    (">Featured Projects<", ">Produtos em destaque<"),
    (">Selected Works<", ">Mimos selecionados<"),
    (">HeyGluco<", ">RAÇÃO NATURAL<"),
    (">Health &amp; Wellness<", ">Alimentação<"),
    (">THE BAGEL BAR<", ">PETISCOS<"),
    (">TANTI MARIA<", ">BRINQUEDOS<"),
    (">Food &amp; Retail<", ">Diversão<"),
    (">MUNCHIES AND CREAM<", ">CAMAS &amp; CASINHAS<"),
    (">MVP<", ">COLEIRAS &amp; GUIAS<"),
    (">Sports &amp; Talent Management<", ">Passeio<"),
    (">YUM YUM<", ">HIGIENE &amp; BELEZA<"),
    (">WE COULD KEEP GOING, BUT THERE’S A WHOLE PAGE FOR THAT.<", ">DAVA PRA CONTINUAR, MAS A LOJA TEM PRATELEIRA DE SOBRA.<"),
    (">The plot thickens<", ">Tem mais<"),
    (">Very convenient<", ">Entrega no bairro<"),
    (">There’s more<", ">Pegue e leve<"),
    (">See all projects<", ">Ver todos os produtos<"),

    # Serviços
    ('<div class="cta-text">Let&#x27;s Talk</div>', '<div class="cta-text">Agendar</div>'),
    (">Our Services<", ">Nossos serviços<"),
    (">THIS IS OUR THING<", ">É A NOSSA PRAIA<"),

    # Depoimentos
    (">TESTIMONIALS<", ">DEPOIMENTOS<"),
    (">APPARENTLY, THEY LIKE US<", ">PELO JEITO, ELES GOSTAM DA GENTE<"),
    (">Working with Bogdan and Diana has been one of the smoothest collaborations I&#x27;ve had<", ">O Thor sai daqui mais feliz do que entrou<"),
    (">Ruxandra Florescu<", ">Mariana Lopes<"),
    (">COO, Dare Digital<", ">Tutora do Thor<"),
    (">They&#x27;re sharp, always responsive, and have a real talent for turning briefs into compelling visuals. No matter the challenge: tight deadlines, shifting requirements, tricky creative constraints, they always show up with solutions. Highly recommend working with them!<",
     ">Ele é um golden que tem medo de secador, e mesmo assim volta do banho abanando o rabo. A equipe tem uma paciência que eu não sei de onde tiram. Explicam tudo, mandam foto durante o banho e nunca apressam nada. Recomendo de olhos fechados!<"),
    (">Bogdan and Diana truly brought HeyGluco to life<", ">Cuidaram da Mel como se fosse deles<"),
    (">Luiza Zamfirescu<", ">Rafael Costa<"),
    (">Co-Founder, HeyGluco<", ">Tutor da Mel<"),
    (">Both of them are truly amazing humans, with an incredible amount of creativity and talent. They took our vision, understood it completely, and brought it to life in ways that went beyond anything we could have imagined. We absolutely loved working with them and feel incredibly lucky that, along the way, we got to call them friends. We cannot brag about them or recommend them highly enough. They are the kind of people you feel lucky to have found, and luckier to have worked with! ❤️<",
     ">A Mel passou mal numa sexta no fim da tarde e fomos atendidos na hora. Fizeram os exames, explicaram cada passo e ligaram no dia seguinte para saber como ela estava. Hoje ela está ótima e a gente virou cliente para sempre. Não dá para agradecer o suficiente. ❤️<"),
    (">Working with Two26 is a bit like brainstorming ideas with your best friends<", ">Levar a Pipoca lá é como visitar amigos<"),
    (">Vlad Belcin<", ">Juliana Prado<"),
    (">Sr. Copywriter, Dare Digital<", ">Tutora da Pipoca e do Biscoito<"),
    (">Always fun, always insightful, always constructive. It hardly feels like working, cause the whole process is always so smooth. That&#x27;s what you get for getting the job done with cool creatives, I guess.<",
     ">Sempre simpáticos, sempre atenciosos, sempre com um petisco no bolso. Nem parece consulta, de tão tranquilo. Acho que é isso que acontece quando quem cuida gosta de verdade de bicho.<"),
    (">Four projects and counting<", ">Três gatos e contando<"),
    (">Ionut Belet<", ">Pedro Almeida<"),
    (">Founder, MVP Agency<", ">Tutor da Luna, da Nina e do Frajola<"),
    (">We’ve worked together on two websites and two visual identities so far, and it’s been a pleasure every time. Great ideas, really well executed, and just lovely people to work with. Pretty sure we’re not done yet.<",
     ">Já foram três castrações, um monte de vacinas e uma bola de pelo misteriosa, e todas as vezes foi um prazer. Atendimento ótimo, tudo muito bem feito e uma equipe querida. Tenho certeza de que ainda vem mais gato por aí.<"),
    (">Better than we imagined<", ">Melhor do que a gente imaginava<"),
    (">Monica Tantu<", ">Camila Ribeiro<"),
    (">Co-Founder, Merci<", ">Tutora do Paçoca<"),
    (">Working with Two26 on our brand identity was a great experience from start to finish. They’re incredibly creative and thoughtful, but also easy to work with and genuinely invested in getting things right. They brought ideas we wouldn’t have thought of ourselves and gave the brand a personality that really feels like us. You can tell they care about the work, but also about the people behind it.<",
     ">Adotamos o Paçoca já adulto e com medo de tudo. Na PATA 26 ele foi tratado com uma calma que fez toda a diferença: hoje entra na clínica sozinho e ainda pede carinho na recepção. Dá para ver que eles se importam com o bicho e também com quem está do outro lado da guia.<"),

    # FAQ
    (">Frequently Asked Questions<", ">Perguntas frequentes<"),
    (">THINGS YOU MIGHT ASK<", ">COISAS QUE VOCÊ PODE PERGUNTAR<"),
    (">Footer heading placeholder<", ">Footer heading placeholder<"),

    # Footer
    (">Okay, that&#x27;s enough website<", ">Pronto, chega de site<"),
    (">Email us<", ">Mande um e-mail<"),
    (">Main Menu<", ">Menu<"),
    (">Behance<", ">WhatsApp<"),
    (">LinkedIn<", ">TikTok<"),
    (">Linkedin<", ">WhatsApp<"),
    (">Handmade by humans.<br/>Well, digitally<", ">Feito à mão por humanos.<br/>Bom, digitalmente<"),
    (">Bucharest,<br/>Romania<", ">São Paulo,<br/>Brasil<"),
    (">© Copyright 2026 - Two26 Studio<", ">© 2026 - PATA 26 Petshop &amp; Clínica<"),
]

FAQ = [
    ("What kind of projects do you take on?", "Vocês atendem quais bichos?",
     "Cães e gatos são a maioria, mas também recebemos coelhos, roedores e aves para consulta. No banho e tosa, só cães e gatos. Se o seu é diferentão, pergunta que a gente responde."),
    ("How much does a branding project cost?", "Quanto custa uma consulta?",
     "Depende do que o seu pet precisa. Consulta de rotina, retorno e atendimento de urgência têm valores diferentes, e exames são orçados à parte. Chama a gente que passamos tudo certinho, sem número tirado da cartola."),
    ("Can you work with a brand that already exists?", "Posso trazer o histórico de outra clínica?",
     "Claro. Nem tudo precisa começar do zero. Traga a carteirinha de vacinas e os exames anteriores que a gente continua o cuidado de onde parou."),
    ("Do you work with clients outside Romania?", "Vocês buscam e levam o pet?",
     "Sim. Temos leva e traz no bairro e arredores, com caixa de transporte e motorista que entende de bicho. É só combinar o horário na hora de agendar."),
    ("What if we don’t like the first concepts?", "E se meu pet não gostar do banho?",
     "A gente vai com calma. Tem bicho que precisa de mais pausa, de petisco ou de conversa, e ninguém aqui faz nada no grito. Se ficar estressado demais, paramos e conversamos com você sobre o melhor caminho."),
    ("How involved do we need to be?", "Posso acompanhar o atendimento?",
     "Na consulta, pode e deve. No banho e tosa, mandamos fotos durante o processo. Só pedimos para não ficar no salão: com o tutor por perto, tem bicho que não sossega nem por decreto."),
    ("Can you start yesterday?", "Dá para encaixar hoje?",
     "Para banho, às vezes dá. Para urgência veterinária, sempre damos um jeito no horário da clínica. Manda uma mensagem que a gente diz na hora o que é possível."),
    ("Do you work with small businesses?", "Atendem filhote e bicho idoso?",
     "Sim. Do primeiro check-up do filhote ao acompanhamento do idoso, adaptamos o cuidado para cada fase da vida."),
    ("Do you also develop websites?", "Vocês vendem ração e remédio?",
     "Vendemos ração, petiscos, brinquedos e acessórios na loja. Medicamentos, só com receita do veterinário, e a gente ajuda a encontrar o que foi prescrito."),
    ("What’s with all the cats?", "E esses gatos aí?",
     "São o Oreo e o Oliver. Oficialmente não trabalham na PATA 26, mas acabaram virando parte da marca. Dormem em todas as reuniões e contribuem muito pouco. A gente deixa ficar."),
]

SERVICE_TEXTS = ["Consulta", "veterinária", "Vacinas", "e check-up", "Exames", "e imagem", "Cirurgia",
                 "Banho", "e tosa", "Pronto-", "socorro", "Hotel", "e creche"]
SERVICE_PARAS = [
    "Do check-up de rotina ao “ele está estranho hoje”, a gente examina com calma e explica tudo.",
    "Carteirinha em dia e o protocolo certo para cada fase da vida, do filhote ao idoso.",
    "Laboratório e imagem para descobrir o que está acontecendo, sem achismo.",
    "Castração e procedimentos com equipe preparada e acompanhamento de perto no pós-operatório.",
    "Cheiroso, escovado e com o corte que combina com ele. E com você também.",
    "Imprevisto acontece. Atendemos urgências durante todo o horário da clínica, sem fila de espera.",
    "Enquanto você viaja ou trabalha, ele brinca, come e tira soneca com supervisão o dia inteiro.",
]

missing = []
for old, new in PAIRS:
    if old == new:
        continue
    if old not in html:
        missing.append(old[:70])
    html = html.replace(old, new)

for q_old, q_new, a_new in FAQ:
    if q_old not in html:
        missing.append(q_old)
        continue
    html = html.replace(q_old, q_new, 1)
    # a resposta é o primeiro .faq-answer depois da pergunta
    i = html.find(q_new)
    m = re.compile(r'(<p class="faq-answer">)(.*?)(</p>)', re.S).search(html, i)
    html = html[: m.start(2)] + a_new + html[m.end(2):]

def replace_in_order(pattern, values, label):
    global html
    matches = list(re.finditer(pattern, html))
    if len(matches) != len(values):
        missing.append(f"{label}: achei {len(matches)}, esperava {len(values)}")
        return
    for m, v in reversed(list(zip(matches, values))):
        html = html[: m.start(2)] + v + html[m.end(2):]

# Sobre: os dois textos têm um separador de linha Unicode (U+2028) do Webflow, então vão por regex
replace_in_order(r'(<div class="about-text">)(A BIT ABOUT US[^<]*)(</div>)', ["UM POUCO SOBRE NÓS "], "about-text")
replace_in_order(r'(<p class="about-para">)(We believe[^<]*)(</p>)', [
    "A gente acredita que cuidar bem exige atenção. Por isso a equipe é pequena e o envolvimento é grande, "
    "para cada bicho ter a nossa atenção inteira. Do primeiro banho à consulta de rotina, tratamos todo mundo como da família."
], "about-para")
replace_in_order(r'(<div class="project-detail-text">)(Food &amp; Beverage)(</div>)',
                 ["Recompensas", "Conforto", "Cuidados"], "categorias de produto")
replace_in_order(r'(<div class="service-text">)([^<]*)(</div>)', SERVICE_TEXTS, "service-text")
replace_in_order(r'(<p class="service-block-para">)([^<]*)(</p>)', SERVICE_PARAS, "service-block-para")

if missing:
    print("NÃO ENCONTRADO (nada foi gravado):")
    for x in missing:
        print("  -", x)
    sys.exit(1)

open(PATH, "w", encoding="utf-8").write(html)
left = [w for w in ["Two26", "two26.studio", "Bogdan", "Diana", "project", "Bucharest"] if w in re.sub(r"<[^>]*>", " ", html)]
print("ok. Restos em texto visível:", left or "nenhum")
