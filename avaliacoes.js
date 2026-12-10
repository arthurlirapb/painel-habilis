/* =====================================================================
   App "Avaliações" do Painel de Desempenho Habilis (v1 · 09/12/2026)
   Esteira das provas de 2027 (v2 · 10/12/2026): envio em janelas → revisão → edição →
   configuração técnica → aplicação → gabarito → digitalização → correção →
   validação → notas na Active. Prazos em dias úteis a partir do dia da prova,
   calculados do Calendário 2027 e dos Horários 2027 (dados embutidos abaixo).
   Marcações no Supabase (aval_status, RPCs aval_dados e aval_marcar).
   A integração com a Lize (favorito "Atualizar Lize") preenche as mesmas
   marcações quando os cadernos de 2027 existirem.
   ===================================================================== */
const AV_DATA = {"feriados":["2026-12-08","2026-12-24","2026-12-25","2026-12-31","2027-01-01","2027-02-08","2027-02-09","2027-02-10","2027-03-25","2027-03-26","2027-04-21","2027-05-01","2027-05-27","2027-06-24","2027-06-25","2027-07-01","2027-07-02","2027-07-03","2027-07-04","2027-07-05","2027-07-06","2027-07-07","2027-07-08","2027-07-09","2027-07-10","2027-07-11","2027-07-12","2027-07-13","2027-07-14","2027-07-15","2027-07-16","2027-07-17","2027-07-18","2027-07-19","2027-07-20","2027-07-21","2027-07-22","2027-07-23","2027-07-24","2027-07-25","2027-07-26","2027-07-27","2027-07-28","2027-07-29","2027-07-30","2027-07-31","2027-08-05","2027-09-07","2027-10-12","2027-10-18","2027-11-02","2027-11-15","2027-11-20","2027-12-08","2027-12-24","2027-12-25","2027-12-31","2028-01-01"],"dias":{"6º ano":{"1":{"AE1":["2027-03-01","2027-03-02","2027-03-03","2027-03-04","2027-03-05"],"AE2":["2027-04-16","2027-04-23"],"REP":["2027-05-03","2027-05-04","2027-05-05","2027-05-06"],"REC":["2027-05-17","2027-05-18","2027-05-19","2027-05-20"]},"2":{"AE1":["2027-06-14","2027-06-15","2027-06-16","2027-06-17","2027-06-18"],"AE2":["2027-08-20","2027-08-27"],"REP":["2027-08-30","2027-08-31","2027-09-01","2027-09-02"],"REC":["2027-09-13","2027-09-14","2027-09-15","2027-09-16"]},"3":{"AE1":["2027-10-04","2027-10-05","2027-10-06","2027-10-07","2027-10-08"],"AE2":["2027-11-19","2027-11-26"],"REP":["2027-11-29","2027-11-30","2027-12-01","2027-12-02"],"REC":["2027-12-13","2027-12-14","2027-12-15","2027-12-16"]},"F":{"FIN":["2028-01-03","2028-01-04","2028-01-05","2028-01-06"]}},"7º ano":{"1":{"AE1":["2027-03-01","2027-03-02","2027-03-03","2027-03-04","2027-03-05"],"AE2":["2027-04-16","2027-04-23"],"REP":["2027-05-03","2027-05-04","2027-05-05","2027-05-06"],"REC":["2027-05-17","2027-05-18","2027-05-19","2027-05-20"]},"2":{"AE1":["2027-06-14","2027-06-15","2027-06-16","2027-06-17","2027-06-18"],"AE2":["2027-08-20","2027-08-27"],"REP":["2027-08-30","2027-08-31","2027-09-01","2027-09-02"],"REC":["2027-09-13","2027-09-14","2027-09-15","2027-09-16"]},"3":{"AE1":["2027-10-04","2027-10-05","2027-10-06","2027-10-07","2027-10-08"],"AE2":["2027-11-19","2027-11-26"],"REP":["2027-11-29","2027-11-30","2027-12-01","2027-12-02"],"REC":["2027-12-13","2027-12-14","2027-12-15","2027-12-16"]},"F":{"FIN":["2028-01-03","2028-01-04","2028-01-05","2028-01-06"]}},"8º ano":{"1":{"AE1":["2027-03-01","2027-03-02","2027-03-03","2027-03-04","2027-03-05"],"AE2":["2027-04-16","2027-04-23"],"REP":["2027-05-03","2027-05-04","2027-05-05","2027-05-06"],"REC":["2027-05-17","2027-05-18","2027-05-19","2027-05-20"]},"2":{"AE1":["2027-06-14","2027-06-15","2027-06-16","2027-06-17","2027-06-18"],"AE2":["2027-08-20","2027-08-27"],"REP":["2027-08-30","2027-08-31","2027-09-01","2027-09-02"],"REC":["2027-09-13","2027-09-14","2027-09-15","2027-09-16"]},"3":{"AE1":["2027-10-04","2027-10-05","2027-10-06","2027-10-07","2027-10-08"],"AE2":["2027-11-19","2027-11-26"],"REP":["2027-11-29","2027-11-30","2027-12-01","2027-12-02"],"REC":["2027-12-13","2027-12-14","2027-12-15","2027-12-16"]},"F":{"FIN":["2028-01-03","2028-01-04","2028-01-05","2028-01-06"]}},"9º ano":{"1":{"AE1":["2027-03-08","2027-03-09","2027-03-10","2027-03-11","2027-03-12"],"AE2":["2027-04-16","2027-04-23"],"REP":["2027-05-03","2027-05-04","2027-05-05","2027-05-06"],"REC":["2027-05-17","2027-05-18","2027-05-19","2027-05-20"]},"2":{"AE1":["2027-06-14","2027-06-15","2027-06-16","2027-06-17","2027-06-18"],"AE2":["2027-08-20","2027-08-27"],"REP":["2027-08-30","2027-08-31","2027-09-01","2027-09-02"],"REC":["2027-09-13","2027-09-14","2027-09-15","2027-09-16"]},"3":{"AE1":["2027-10-04","2027-10-05","2027-10-06","2027-10-07","2027-10-08"],"AE2":["2027-11-26","2027-12-03"],"REP":["2027-12-06","2027-12-07","2027-12-09","2027-12-10"],"REC":["2027-12-20","2027-12-21","2027-12-22","2027-12-23"]},"F":{"FIN":["2028-01-03","2028-01-04","2028-01-05","2028-01-06"]}},"1ª série":{"1":{"AE1":["2027-03-08","2027-03-09","2027-03-10","2027-03-11","2027-03-12"],"AE2":["2027-04-16","2027-04-23"],"REP":["2027-05-03","2027-05-04","2027-05-05","2027-05-06","2027-05-07"],"REC":["2027-05-17","2027-05-18","2027-05-19","2027-05-20"]},"2":{"AE1":["2027-06-14","2027-06-15","2027-06-16","2027-06-17","2027-06-18"],"AE2":["2027-08-20","2027-08-27"],"REP":["2027-08-30","2027-08-31","2027-09-01","2027-09-02","2027-09-03"],"REC":["2027-09-13","2027-09-14","2027-09-15","2027-09-16"]},"3":{"AE1":["2027-10-04","2027-10-05","2027-10-06","2027-10-07","2027-10-08"],"AE2":["2027-11-26","2027-12-03"],"REP":["2027-12-06","2027-12-07","2027-12-09","2027-12-10","2027-12-13"],"REC":["2027-12-20","2027-12-21","2027-12-22","2027-12-23"]},"F":{"FIN":["2028-01-03","2028-01-04","2028-01-05","2028-01-06"]}},"2ª série":{"1":{"AE1":["2027-03-08","2027-03-09","2027-03-10","2027-03-11","2027-03-12"],"AE2":["2027-04-16","2027-04-23"],"REP":["2027-05-03","2027-05-04","2027-05-05","2027-05-06","2027-05-07"],"REC":["2027-05-17","2027-05-18","2027-05-19","2027-05-20"]},"2":{"AE1":["2027-06-14","2027-06-15","2027-06-16","2027-06-17","2027-06-18"],"AE2":["2027-08-20","2027-08-27"],"REP":["2027-08-30","2027-08-31","2027-09-01","2027-09-02","2027-09-03"],"REC":["2027-09-13","2027-09-14","2027-09-15","2027-09-16"]},"3":{"AE1":["2027-10-04","2027-10-05","2027-10-06","2027-10-07","2027-10-08"],"AE2":["2027-11-26","2027-12-03"],"REP":["2027-12-06","2027-12-07","2027-12-09","2027-12-10","2027-12-13"],"REC":["2027-12-20","2027-12-21","2027-12-22","2027-12-23"]},"F":{"FIN":["2028-01-03","2028-01-04","2028-01-05","2028-01-06"]}},"3ª série":{"1":{"EVO":["2027-02-19","2027-02-26"],"AE2":["2027-04-02","2027-04-09"],"REP":["2027-04-12","2027-04-13","2027-04-14","2027-04-15"],"REC":["2027-05-03","2027-05-04","2027-05-05","2027-05-06"]},"2":{"EVO":["2027-05-14","2027-05-21"],"AE2":["2027-06-11","2027-06-18"],"REP":["2027-06-21","2027-06-22","2027-06-23","2027-06-28"],"REC":["2027-08-02","2027-08-03","2027-08-04","2027-08-06"]},"3":{"EVO":["2027-08-20","2027-08-27"],"AE2":["2027-10-08","2027-10-15"],"REP":["2027-10-19","2027-10-20","2027-10-21","2027-10-22"],"REC":["2027-11-22","2027-11-23","2027-11-24","2027-11-25"]},"F":{"FIN":["2027-12-13","2027-12-14","2027-12-15","2027-12-16"]}}},"atrib":[{"unidade":"Sul","turma":"6º ano","disciplina":"Ciências","frente":"A","professor":"Kelfrin","area":"Natureza","revisor":"Emilly Duarte","dia_ae1":"Segunda"},{"unidade":"Sul","turma":"6º ano","disciplina":"Gramática","frente":"","professor":"Maria Eduarda","area":"Linguagens","revisor":"Rafhael Santos","dia_ae1":"Segunda"},{"unidade":"Sul","turma":"6º ano","disciplina":"Arte e Literatura","frente":"","professor":"Alessa","area":"Linguagens","revisor":"Rafhael Santos","dia_ae1":"Terça"},{"unidade":"Sul","turma":"6º ano","disciplina":"Ciências","frente":"B","professor":"Rhuan Mendes","area":"Natureza","revisor":"Emilly Duarte","dia_ae1":"Terça"},{"unidade":"Sul","turma":"6º ano","disciplina":"Filosofia","frente":"","professor":"Venâncio da Silva","area":"Humanas","revisor":"Rafhael Santos","dia_ae1":"Terça"},{"unidade":"Sul","turma":"6º ano","disciplina":"Matemática","frente":"","professor":"Ana Paula","area":"Matemática","revisor":"Arthur Lira","dia_ae1":"Sexta"},{"unidade":"Sul","turma":"6º ano","disciplina":"Inglês","frente":"","professor":"Ingrid Oliveira","area":"Linguagens","revisor":"Rafhael Santos","dia_ae1":"Quarta"},{"unidade":"Sul","turma":"6º ano","disciplina":"História","frente":"","professor":"Albineia","area":"Humanas","revisor":"Rafhael Santos","dia_ae1":"Quinta"},{"unidade":"Sul","turma":"6º ano","disciplina":"Geografia","frente":"","professor":"Fernando Costa","area":"Humanas","revisor":"Rafhael Santos","dia_ae1":"Quinta"},{"unidade":"Sul","turma":"7º ano","disciplina":"Ciências","frente":"A","professor":"Kelfrin","area":"Natureza","revisor":"Emilly Duarte","dia_ae1":"Segunda"},{"unidade":"Sul","turma":"7º ano","disciplina":"Gramática","frente":"","professor":"Maria Eduarda","area":"Linguagens","revisor":"Rafhael Santos","dia_ae1":"Segunda"},{"unidade":"Sul","turma":"7º ano","disciplina":"Ciências","frente":"B","professor":"Rhuan Mendes","area":"Natureza","revisor":"Emilly Duarte","dia_ae1":"Terça"},{"unidade":"Sul","turma":"7º ano","disciplina":"Filosofia","frente":"","professor":"Venâncio da Silva","area":"Humanas","revisor":"Rafhael Santos","dia_ae1":"Terça"},{"unidade":"Sul","turma":"7º ano","disciplina":"Arte e Literatura","frente":"","professor":"Alessa","area":"Linguagens","revisor":"Rafhael Santos","dia_ae1":"Terça"},{"unidade":"Sul","turma":"7º ano","disciplina":"Matemática","frente":"","professor":"Ana Paula","area":"Matemática","revisor":"Arthur Lira","dia_ae1":"Sexta"},{"unidade":"Sul","turma":"7º ano","disciplina":"Inglês","frente":"","professor":"Ingrid Oliveira","area":"Linguagens","revisor":"Rafhael Santos","dia_ae1":"Quarta"},{"unidade":"Sul","turma":"7º ano","disciplina":"Geografia","frente":"","professor":"Fernando Costa","area":"Humanas","revisor":"Rafhael Santos","dia_ae1":"Quinta"},{"unidade":"Sul","turma":"7º ano","disciplina":"História","frente":"","professor":"Albineia","area":"Humanas","revisor":"Rafhael Santos","dia_ae1":"Quinta"},{"unidade":"Sul","turma":"8º ano","disciplina":"Gramática","frente":"","professor":"Maria Eduarda","area":"Linguagens","revisor":"Rafhael Santos","dia_ae1":"Segunda"},{"unidade":"Sul","turma":"8º ano","disciplina":"Ciências","frente":"A","professor":"Kelfrin","area":"Natureza","revisor":"Emilly Duarte","dia_ae1":"Segunda"},{"unidade":"Sul","turma":"8º ano","disciplina":"Filosofia","frente":"","professor":"Venâncio da Silva","area":"Humanas","revisor":"Rafhael Santos","dia_ae1":"Terça"},{"unidade":"Sul","turma":"8º ano","disciplina":"Arte e Literatura","frente":"","professor":"Alessa","area":"Linguagens","revisor":"Rafhael Santos","dia_ae1":"Terça"},{"unidade":"Sul","turma":"8º ano","disciplina":"Ciências","frente":"B","professor":"Rhuan Mendes","area":"Natureza","revisor":"Emilly Duarte","dia_ae1":"Terça"},{"unidade":"Sul","turma":"8º ano","disciplina":"Inglês","frente":"","professor":"Ingrid Oliveira","area":"Linguagens","revisor":"Rafhael Santos","dia_ae1":"Quarta"},{"unidade":"Sul","turma":"8º ano","disciplina":"Matemática","frente":"","professor":"Ana Paula","area":"Matemática","revisor":"Arthur Lira","dia_ae1":"Sexta"},{"unidade":"Sul","turma":"8º ano","disciplina":"Geografia","frente":"","professor":"Fernando Costa","area":"Humanas","revisor":"Rafhael Santos","dia_ae1":"Quinta"},{"unidade":"Sul","turma":"8º ano","disciplina":"História","frente":"","professor":"Albineia","area":"Humanas","revisor":"Rafhael Santos","dia_ae1":"Quinta"},{"unidade":"Sul","turma":"9º ano","disciplina":"Linguagens","frente":"","professor":"Francine","area":"Linguagens","revisor":"Rafhael Santos","dia_ae1":"Segunda"},{"unidade":"Sul","turma":"9º ano","disciplina":"Inglês","frente":"","professor":"Plácido Passos","area":"Linguagens","revisor":"Rafhael Santos","dia_ae1":"Segunda"},{"unidade":"Sul","turma":"9º ano","disciplina":"Filosofia e Sociologia","frente":"","professor":"Michael Douglas","area":"Humanas","revisor":"Rafhael Santos","dia_ae1":"Terça"},{"unidade":"Sul","turma":"9º ano","disciplina":"História","frente":"","professor":"Albineia","area":"Humanas","revisor":"Rafhael Santos","dia_ae1":"Terça"},{"unidade":"Sul","turma":"9º ano","disciplina":"Geografia","frente":"","professor":"Fernando Costa","area":"Humanas","revisor":"Rafhael Santos","dia_ae1":"Terça"},{"unidade":"Sul","turma":"9º ano","disciplina":"Física","frente":"","professor":"Marcos Lima","area":"Natureza","revisor":"Emilly Duarte","dia_ae1":"Quarta"},{"unidade":"Sul","turma":"9º ano","disciplina":"Gramática","frente":"","professor":"Clécio Ferreira","area":"Linguagens","revisor":"Rafhael Santos","dia_ae1":"Quarta"},{"unidade":"Sul","turma":"9º ano","disciplina":"Biologia","frente":"","professor":"Thiago Travassos","area":"Natureza","revisor":"Emilly Duarte","dia_ae1":"Quinta"},{"unidade":"Sul","turma":"9º ano","disciplina":"Química","frente":"","professor":"Oberdhan Fernandes","area":"Natureza","revisor":"Emilly Duarte","dia_ae1":"Quinta"},{"unidade":"Sul","turma":"9º ano","disciplina":"Matemática","frente":"A","professor":"A definir","area":"Matemática","revisor":"Arthur Lira","dia_ae1":"Sexta"},{"unidade":"Sul","turma":"9º ano","disciplina":"Matemática","frente":"B","professor":"Caio Lucas","area":"Matemática","revisor":"Arthur Lira","dia_ae1":"Sexta"},{"unidade":"Sul","turma":"1ª série","disciplina":"Linguagens","frente":"","professor":"Francine","area":"Linguagens","revisor":"Rafhael Santos","dia_ae1":"Segunda"},{"unidade":"Sul","turma":"1ª série","disciplina":"Inglês","frente":"","professor":"Plácido Passos","area":"Linguagens","revisor":"Rafhael Santos","dia_ae1":"Segunda"},{"unidade":"Sul","turma":"1ª série","disciplina":"História","frente":"","professor":"Albineia","area":"Humanas","revisor":"Rafhael Santos","dia_ae1":"Terça"},{"unidade":"Sul","turma":"1ª série","disciplina":"Geografia","frente":"","professor":"Fernando Costa","area":"Humanas","revisor":"Rafhael Santos","dia_ae1":"Terça"},{"unidade":"Sul","turma":"1ª série","disciplina":"Filosofia e Sociologia","frente":"","professor":"Michael Douglas","area":"Humanas","revisor":"Rafhael Santos","dia_ae1":"Terça"},{"unidade":"Sul","turma":"1ª série","disciplina":"Biologia","frente":"A","professor":"Michael Martins","area":"Natureza","revisor":"Emilly Duarte","dia_ae1":"Quarta"},{"unidade":"Sul","turma":"1ª série","disciplina":"Química","frente":"A","professor":"Diogo Santos","area":"Natureza","revisor":"Emilly Duarte","dia_ae1":"Quarta"},{"unidade":"Sul","turma":"1ª série","disciplina":"Física","frente":"A","professor":"Marcos Lima","area":"Natureza","revisor":"Emilly Duarte","dia_ae1":"Quarta"},{"unidade":"Sul","turma":"1ª série","disciplina":"Química","frente":"B","professor":"Oberdhan Fernandes","area":"Natureza","revisor":"Emilly Duarte","dia_ae1":"Quinta"},{"unidade":"Sul","turma":"1ª série","disciplina":"Física","frente":"B","professor":"Paulo Rafael","area":"Natureza","revisor":"Emilly Duarte","dia_ae1":"Quinta"},{"unidade":"Sul","turma":"1ª série","disciplina":"Biologia","frente":"B","professor":"Thiago Travassos","area":"Natureza","revisor":"Emilly Duarte","dia_ae1":"Quinta"},{"unidade":"Sul","turma":"1ª série","disciplina":"Matemática","frente":"B","professor":"Caio Lucas","area":"Matemática","revisor":"Arthur Lira","dia_ae1":"Sexta"},{"unidade":"Sul","turma":"1ª série","disciplina":"Matemática","frente":"A","professor":"A definir","area":"Matemática","revisor":"Arthur Lira","dia_ae1":"Sexta"},{"unidade":"Sul","turma":"2ª série","disciplina":"Inglês","frente":"","professor":"Plácido Passos","area":"Linguagens","revisor":"Rafhael Santos","dia_ae1":"Segunda"},{"unidade":"Sul","turma":"2ª série","disciplina":"Linguagens","frente":"","professor":"Francine","area":"Linguagens","revisor":"Rafhael Santos","dia_ae1":"Segunda"},{"unidade":"Sul","turma":"2ª série","disciplina":"Geografia","frente":"","professor":"Fernando Costa","area":"Humanas","revisor":"Rafhael Santos","dia_ae1":"Terça"},{"unidade":"Sul","turma":"2ª série","disciplina":"Filosofia e Sociologia","frente":"","professor":"Michael Douglas","area":"Humanas","revisor":"Rafhael Santos","dia_ae1":"Terça"},{"unidade":"Sul","turma":"2ª série","disciplina":"História","frente":"","professor":"Albineia","area":"Humanas","revisor":"Rafhael Santos","dia_ae1":"Terça"},{"unidade":"Sul","turma":"2ª série","disciplina":"Física","frente":"A","professor":"Marcos Lima","area":"Natureza","revisor":"Emilly Duarte","dia_ae1":"Quarta"},{"unidade":"Sul","turma":"2ª série","disciplina":"Biologia","frente":"A","professor":"Michael Martins","area":"Natureza","revisor":"Emilly Duarte","dia_ae1":"Quarta"},{"unidade":"Sul","turma":"2ª série","disciplina":"Química","frente":"A","professor":"Diogo Santos","area":"Natureza","revisor":"Emilly Duarte","dia_ae1":"Quarta"},{"unidade":"Sul","turma":"2ª série","disciplina":"Física","frente":"B","professor":"Paulo Rafael","area":"Natureza","revisor":"Emilly Duarte","dia_ae1":"Quinta"},{"unidade":"Sul","turma":"2ª série","disciplina":"Biologia","frente":"B","professor":"Thiago Travassos","area":"Natureza","revisor":"Emilly Duarte","dia_ae1":"Quinta"},{"unidade":"Sul","turma":"2ª série","disciplina":"Química","frente":"B","professor":"Oberdhan Fernandes","area":"Natureza","revisor":"Emilly Duarte","dia_ae1":"Quinta"},{"unidade":"Sul","turma":"2ª série","disciplina":"Matemática","frente":"A","professor":"A definir","area":"Matemática","revisor":"Arthur Lira","dia_ae1":"Sexta"},{"unidade":"Sul","turma":"2ª série","disciplina":"Matemática","frente":"B","professor":"Caio Lucas","area":"Matemática","revisor":"Arthur Lira","dia_ae1":"Sexta"},{"unidade":"Sul","turma":"3ª série","disciplina":"História Geral","frente":"","professor":"Renato Elias","area":"Humanas","revisor":"Rafhael Santos","dia_ae1":"Segunda"},{"unidade":"Sul","turma":"3ª série","disciplina":"Linguagens","frente":"","professor":"Victor Medeiros","area":"Linguagens","revisor":"Rafhael Santos","dia_ae1":"Segunda"},{"unidade":"Sul","turma":"3ª série","disciplina":"Biologia","frente":"A","professor":"Thiago Travassos","area":"Natureza","revisor":"Emilly Duarte","dia_ae1":"Terça"},{"unidade":"Sul","turma":"3ª série","disciplina":"Química","frente":"A","professor":"Erazer Amorim","area":"Natureza","revisor":"Emilly Duarte","dia_ae1":"Terça"},{"unidade":"Sul","turma":"3ª série","disciplina":"Física","frente":"A","professor":"Paulo Rafael","area":"Natureza","revisor":"Emilly Duarte","dia_ae1":"Terça"},{"unidade":"Sul","turma":"3ª série","disciplina":"Química","frente":"B","professor":"Iury Silva","area":"Natureza","revisor":"Emilly Duarte","dia_ae1":"Quarta"},{"unidade":"Sul","turma":"3ª série","disciplina":"Física","frente":"B","professor":"Daniel Taveira","area":"Natureza","revisor":"Emilly Duarte","dia_ae1":"Quarta"},{"unidade":"Sul","turma":"3ª série","disciplina":"Biologia","frente":"B","professor":"Michael Martins","area":"Natureza","revisor":"Emilly Duarte","dia_ae1":"Quarta"},{"unidade":"Sul","turma":"3ª série","disciplina":"Geografia","frente":"","professor":"Thiago Araújo","area":"Humanas","revisor":"Rafhael Santos","dia_ae1":"Quinta"},{"unidade":"Sul","turma":"3ª série","disciplina":"Filosofia e Sociologia","frente":"","professor":"Dinho Zâmbia","area":"Humanas","revisor":"Rafhael Santos","dia_ae1":"Quinta"},{"unidade":"Sul","turma":"3ª série","disciplina":"História do Brasil","frente":"","professor":"João Marcelo","area":"Humanas","revisor":"Rafhael Santos","dia_ae1":"Quinta"},{"unidade":"Sul","turma":"3ª série","disciplina":"Matemática","frente":"B","professor":"Diogo Gomes","area":"Matemática","revisor":"Arthur Lira","dia_ae1":"Sexta"},{"unidade":"Sul","turma":"3ª série","disciplina":"Matemática","frente":"A","professor":"Rafaela Vasconcelos","area":"Matemática","revisor":"Arthur Lira","dia_ae1":"Sexta"},{"unidade":"Sul","turma":"3ª série","disciplina":"Inglês","frente":"","professor":"Plácido Passos","area":"Linguagens","revisor":"Rafhael Santos","dia_ae1":"Quinta"},{"unidade":"Sul","turma":"3ª série","disciplina":"Espanhol","frente":"","professor":"Danillo Guimarães","area":"Linguagens","revisor":"Rafhael Santos","dia_ae1":"Quinta"},{"unidade":"Bessa","turma":"9º ano","disciplina":"Física","frente":"","professor":"Daniel Taveira","area":"Natureza","revisor":"Emilly Duarte","dia_ae1":"Segunda"},{"unidade":"Bessa","turma":"9º ano","disciplina":"Gramática","frente":"","professor":"Clécio Ferreira","area":"Linguagens","revisor":"Rafhael Santos","dia_ae1":"Segunda"},{"unidade":"Bessa","turma":"9º ano","disciplina":"Linguagens","frente":"","professor":"Victor Medeiros","area":"Linguagens","revisor":"Rafhael Santos","dia_ae1":"Terça"},{"unidade":"Bessa","turma":"9º ano","disciplina":"Inglês","frente":"","professor":"Plácido Passos","area":"Linguagens","revisor":"Rafhael Santos","dia_ae1":"Terça"},{"unidade":"Bessa","turma":"9º ano","disciplina":"Biologia","frente":"","professor":"Mônica Travassos","area":"Natureza","revisor":"Emilly Duarte","dia_ae1":"Quarta"},{"unidade":"Bessa","turma":"9º ano","disciplina":"Química","frente":"","professor":"Oberdhan Fernandes","area":"Natureza","revisor":"Emilly Duarte","dia_ae1":"Quarta"},{"unidade":"Bessa","turma":"9º ano","disciplina":"Matemática","frente":"A","professor":"Rafaela Vasconcelos","area":"Matemática","revisor":"Arthur Lira","dia_ae1":"Quinta"},{"unidade":"Bessa","turma":"9º ano","disciplina":"Matemática","frente":"B","professor":"Diogo Gomes","area":"Matemática","revisor":"Arthur Lira","dia_ae1":"Quinta"},{"unidade":"Bessa","turma":"9º ano","disciplina":"História","frente":"","professor":"João Marcelo","area":"Humanas","revisor":"Rafhael Santos","dia_ae1":"Sexta"},{"unidade":"Bessa","turma":"9º ano","disciplina":"Geografia","frente":"","professor":"Fernando Costa","area":"Humanas","revisor":"Rafhael Santos","dia_ae1":"Sexta"},{"unidade":"Bessa","turma":"9º ano","disciplina":"Filosofia e Sociologia","frente":"","professor":"Rodolfo Hiroshi","area":"Humanas","revisor":"Rafhael Santos","dia_ae1":"Sexta"},{"unidade":"Bessa","turma":"1ª série","disciplina":"Química","frente":"B","professor":"Oberdhan Fernandes","area":"Natureza","revisor":"Emilly Duarte","dia_ae1":"Segunda"},{"unidade":"Bessa","turma":"1ª série","disciplina":"Biologia","frente":"B","professor":"Max Galvão","area":"Natureza","revisor":"Emilly Duarte","dia_ae1":"Segunda"},{"unidade":"Bessa","turma":"1ª série","disciplina":"Física","frente":"B","professor":"Daniel Taveira","area":"Natureza","revisor":"Emilly Duarte","dia_ae1":"Segunda"},{"unidade":"Bessa","turma":"1ª série","disciplina":"Linguagens","frente":"","professor":"Victor Medeiros","area":"Linguagens","revisor":"Rafhael Santos","dia_ae1":"Terça"},{"unidade":"Bessa","turma":"1ª série","disciplina":"Inglês","frente":"","professor":"Plácido Passos","area":"Linguagens","revisor":"Rafhael Santos","dia_ae1":"Terça"},{"unidade":"Bessa","turma":"1ª série","disciplina":"Física","frente":"A","professor":"Paulo Rafael","area":"Natureza","revisor":"Emilly Duarte","dia_ae1":"Quarta"},{"unidade":"Bessa","turma":"1ª série","disciplina":"Biologia","frente":"A","professor":"Mônica Travassos","area":"Natureza","revisor":"Emilly Duarte","dia_ae1":"Quarta"},{"unidade":"Bessa","turma":"1ª série","disciplina":"Química","frente":"A","professor":"Oberdhan Fernandes","area":"Natureza","revisor":"Emilly Duarte","dia_ae1":"Quarta"},{"unidade":"Bessa","turma":"1ª série","disciplina":"Matemática","frente":"B","professor":"Diogo Gomes","area":"Matemática","revisor":"Arthur Lira","dia_ae1":"Quinta"},{"unidade":"Bessa","turma":"1ª série","disciplina":"Matemática","frente":"A","professor":"Rafaela Vasconcelos","area":"Matemática","revisor":"Arthur Lira","dia_ae1":"Quinta"},{"unidade":"Bessa","turma":"1ª série","disciplina":"Filosofia e Sociologia","frente":"","professor":"Rodolfo Hiroshi","area":"Humanas","revisor":"Rafhael Santos","dia_ae1":"Sexta"},{"unidade":"Bessa","turma":"1ª série","disciplina":"História","frente":"","professor":"João Marcelo","area":"Humanas","revisor":"Rafhael Santos","dia_ae1":"Sexta"},{"unidade":"Bessa","turma":"1ª série","disciplina":"Geografia","frente":"","professor":"Fernando Costa","area":"Humanas","revisor":"Rafhael Santos","dia_ae1":"Sexta"},{"unidade":"Bessa","turma":"2ª série","disciplina":"Física","frente":"B","professor":"Daniel Taveira","area":"Natureza","revisor":"Emilly Duarte","dia_ae1":"Segunda"},{"unidade":"Bessa","turma":"2ª série","disciplina":"Química","frente":"B","professor":"Oberdhan Fernandes","area":"Natureza","revisor":"Emilly Duarte","dia_ae1":"Segunda"},{"unidade":"Bessa","turma":"2ª série","disciplina":"Biologia","frente":"B","professor":"Max Galvão","area":"Natureza","revisor":"Emilly Duarte","dia_ae1":"Segunda"},{"unidade":"Bessa","turma":"2ª série","disciplina":"Inglês","frente":"","professor":"Plácido Passos","area":"Linguagens","revisor":"Rafhael Santos","dia_ae1":"Terça"},{"unidade":"Bessa","turma":"2ª série","disciplina":"Linguagens","frente":"","professor":"Victor Medeiros","area":"Linguagens","revisor":"Rafhael Santos","dia_ae1":"Terça"},{"unidade":"Bessa","turma":"2ª série","disciplina":"Química","frente":"A","professor":"Oberdhan Fernandes","area":"Natureza","revisor":"Emilly Duarte","dia_ae1":"Quarta"},{"unidade":"Bessa","turma":"2ª série","disciplina":"Física","frente":"A","professor":"Paulo Rafael","area":"Natureza","revisor":"Emilly Duarte","dia_ae1":"Quarta"},{"unidade":"Bessa","turma":"2ª série","disciplina":"Biologia","frente":"A","professor":"Mônica Travassos","area":"Natureza","revisor":"Emilly Duarte","dia_ae1":"Quarta"},{"unidade":"Bessa","turma":"2ª série","disciplina":"Matemática","frente":"A","professor":"Rafaela Vasconcelos","area":"Matemática","revisor":"Arthur Lira","dia_ae1":"Quinta"},{"unidade":"Bessa","turma":"2ª série","disciplina":"Matemática","frente":"B","professor":"Diogo Gomes","area":"Matemática","revisor":"Arthur Lira","dia_ae1":"Quinta"},{"unidade":"Bessa","turma":"2ª série","disciplina":"Geografia","frente":"","professor":"Fernando Costa","area":"Humanas","revisor":"Rafhael Santos","dia_ae1":"Sexta"},{"unidade":"Bessa","turma":"2ª série","disciplina":"Filosofia e Sociologia","frente":"","professor":"Rodolfo Hiroshi","area":"Humanas","revisor":"Rafhael Santos","dia_ae1":"Sexta"},{"unidade":"Bessa","turma":"2ª série","disciplina":"História","frente":"","professor":"João Marcelo","area":"Humanas","revisor":"Rafhael Santos","dia_ae1":"Sexta"},{"unidade":"Bessa","turma":"3ª série","disciplina":"Linguagens","frente":"","professor":"Victor Medeiros","area":"Linguagens","revisor":"Rafhael Santos","dia_ae1":"Segunda"},{"unidade":"Bessa","turma":"3ª série","disciplina":"História Geral","frente":"","professor":"Renato Elias","area":"Humanas","revisor":"Rafhael Santos","dia_ae1":"Segunda"},{"unidade":"Bessa","turma":"3ª série","disciplina":"Química","frente":"A","professor":"Erazer Amorim","area":"Natureza","revisor":"Emilly Duarte","dia_ae1":"Terça"},{"unidade":"Bessa","turma":"3ª série","disciplina":"Física","frente":"A","professor":"Paulo Rafael","area":"Natureza","revisor":"Emilly Duarte","dia_ae1":"Terça"},{"unidade":"Bessa","turma":"3ª série","disciplina":"Biologia","frente":"A","professor":"Thiago Travassos","area":"Natureza","revisor":"Emilly Duarte","dia_ae1":"Terça"},{"unidade":"Bessa","turma":"3ª série","disciplina":"Biologia","frente":"B","professor":"Max Galvão","area":"Natureza","revisor":"Emilly Duarte","dia_ae1":"Quarta"},{"unidade":"Bessa","turma":"3ª série","disciplina":"Química","frente":"B","professor":"Iury Silva","area":"Natureza","revisor":"Emilly Duarte","dia_ae1":"Quarta"},{"unidade":"Bessa","turma":"3ª série","disciplina":"Física","frente":"B","professor":"Daniel Taveira","area":"Natureza","revisor":"Emilly Duarte","dia_ae1":"Quarta"},{"unidade":"Bessa","turma":"3ª série","disciplina":"História do Brasil","frente":"","professor":"João Marcelo","area":"Humanas","revisor":"Rafhael Santos","dia_ae1":"Quinta"},{"unidade":"Bessa","turma":"3ª série","disciplina":"Geografia","frente":"","professor":"Thiago Araújo","area":"Humanas","revisor":"Rafhael Santos","dia_ae1":"Quinta"},{"unidade":"Bessa","turma":"3ª série","disciplina":"Filosofia e Sociologia","frente":"","professor":"Dinho Zâmbia","area":"Humanas","revisor":"Rafhael Santos","dia_ae1":"Quinta"},{"unidade":"Bessa","turma":"3ª série","disciplina":"Matemática","frente":"A","professor":"Rafaela Vasconcelos","area":"Matemática","revisor":"Arthur Lira","dia_ae1":"Sexta"},{"unidade":"Bessa","turma":"3ª série","disciplina":"Matemática","frente":"B","professor":"Diogo Gomes","area":"Matemática","revisor":"Arthur Lira","dia_ae1":"Sexta"},{"unidade":"Bessa","turma":"3ª série","disciplina":"Inglês","frente":"","professor":"Plácido Passos","area":"Linguagens","revisor":"Rafhael Santos","dia_ae1":"Quinta"},{"unidade":"Bessa","turma":"3ª série","disciplina":"Espanhol","frente":"","professor":"Danillo Guimarães","area":"Linguagens","revisor":"Rafhael Santos","dia_ae1":"Quinta"}],"gerado":"2026-12-09"};
const AV_FER = new Set(AV_DATA.feriados);
const AV_TIPOS = [['AE1','AE1'],['AE2','AE2 (simulado)'],['REP1','Reposição de AE1'],['REP2','Reposição de AE2'],['REPU','Reposição Unificada (3ª série)'],['REC','Recuperação'],['FIN','Prova final']];
/* janelas de envio das provas pelos professores (definidas pelo Arthur em 10/12/2026) */
const AV_JAN = {
  '1': {E1:['2027-02-15','2027-02-20'], E2:['2027-02-23','2027-03-03'], T:['2027-02-15','2027-02-20']},
  '2': {E1:['2027-04-26','2027-04-30'], E2:['2027-05-31','2027-06-04'], T:['2027-04-26','2027-04-29']},
  '3': {E1:['2027-08-23','2027-08-26'], E2:['2027-10-04','2027-10-11'], T:['2027-09-06','2027-09-08']},
  F: ['2027-11-22','2027-11-26']};
const AV_TIPO_N = Object.fromEntries(AV_TIPOS.concat([['EVO','AE1 · Evolucional']]));
const AV_AREA_I = {Linguagens:0, Humanas:1, Natureza:2, 'Matemática':3};
const AV_DOW = {Segunda:1, 'Terça':2, Quarta:3, Quinta:4, Sexta:5};
const AV_ET = [
  ['elaboracao','Envio'],['revisao','Revisão'],['edicao','Edição'],['config','Config. técnica'],
  ['gabarito','Gabarito'],['digitalizacao','Digitalização'],['correcao','Correção'],['validacao','Validação de recursos'],['notas','Notas na Active']];
const AV_ET_EVO = [['resultado','Resultado Evolucional'],['parametrizacao','Parametrização'],['notas','Notas na Active']];
const AV_ET_N = Object.fromEntries(AV_ET.concat(AV_ET_EVO));
const AV_ET_TIP = {
  elaboracao:'Professor envia a prova na Lize, com gabarito comentado, dentro da janela de envio do trimestre',
  revisao:'Revisor da área aprova ou devolve ao professor (5 dias úteis após a janela); imagens ou textos ilegíveis são rejeitados aqui',
  edicao:'Professor ajusta o que voltou da revisão (+5 dias úteis)',
  config:'Auxiliares: aplicação, malote, cartões-resposta e impressão (+5 dias úteis). O modelo do caderno sai da importação, com o padrão de impressão',
  gabarito:'Gabarito comentado liberado aos alunos às 18h do dia da prova',
  digitalizacao:'Auxiliares digitalizam, fazem o upload e validam as páginas (D+2)',
  correcao:'Objetivas: plataforma · abertas (6º–8º): professores na Lize em 7 dias corridos',
  validacao:'Depois da conferência dos gabaritos, os professores analisam os recursos e corrigem o gabarito (D+3)',
  notas:'Auxiliares extraem os dados da Lize e lançam na Active (D+4)',
  resultado:'Evolucional divulga o resultado 7 dias corridos depois do 2º dia',
  parametrizacao:'Direção de Desempenho calcula a nota parametrizada (+2 dias úteis)'};
const AV_AUX = {Sul:'Lorenna Farias', Bessa:'Taciana Siqueira'};
let AV = null, AV_ERR = '', AV_PROMISE = null, AV_ITEMS = null;
const avState = {sub:'painel', uni:'Todas', turma:'Todas', tipo:'Todas', tri:null, sit:'Todas', q:'', pag:0};

(function avCss(){
  const s = document.createElement('style');
  s.textContent = `
  .av-sub{display:flex;gap:6px;flex-wrap:wrap;margin:4px 0 12px}
  .av-sub button{border:1px solid var(--line);background:var(--card);color:var(--ink-2);border-radius:999px;padding:6px 13px;font-size:.84rem;cursor:pointer}
  .av-sub button.on{background:var(--accent,#51a8b1);border-color:transparent;color:#fff;font-weight:700}
  .av-filt{display:flex;gap:10px;flex-wrap:wrap;align-items:flex-end;margin:0 0 14px;padding:10px 12px;background:var(--card);border:1px solid var(--line);border-radius:12px}
  .av-filt label{display:flex;flex-direction:column;font-size:.7rem;color:var(--ink-2);gap:4px;font-weight:700;text-transform:uppercase;letter-spacing:.3px}
  .av-filt select,.av-filt input{padding:6px 9px;border:1px solid var(--line);border-radius:8px;background:var(--surface);color:var(--ink);font-size:.86rem;min-width:110px}
  .av-kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:10px;margin:0 0 16px}
  .av-kpi{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:11px 14px;border-top:4px solid var(--c,#51a8b1)}
  .av-kpi .v{font-size:1.7rem;font-weight:800;line-height:1.1}.av-kpi .k{font-size:.72rem;text-transform:uppercase;font-weight:800;color:var(--ink-2);letter-spacing:.3px}
  .av-kpi .s{font-size:.76rem;color:var(--ink-3);margin-top:2px}
  .av-funil{display:grid;grid-template-columns:repeat(9,1fr);gap:6px;margin:6px 0 4px}
  .av-funil .f{background:var(--card);border:1px solid var(--line);border-radius:10px;padding:8px 8px 9px;text-align:center;cursor:pointer}
  .av-funil .f:hover{border-color:var(--accent,#51a8b1)}
  .av-funil .f .n{font-size:1.35rem;font-weight:800}.av-funil .f .t{font-size:.7rem;font-weight:700;color:var(--ink-2);text-transform:uppercase;line-height:1.2;min-height:2.4em}
  .av-funil .f .l{font-size:.72rem;color:var(--flag-bad);font-weight:700;min-height:1.1em}
  .av-funil .f .bar{height:5px;border-radius:9px;background:var(--surface-2);margin-top:5px;overflow:hidden}.av-funil .f .bar span{display:block;height:100%;background:var(--accent,#51a8b1)}
  .av-two{display:grid;grid-template-columns:1.3fr 1fr;gap:14px}
  @media (max-width:980px){.av-two{grid-template-columns:1fr}.av-funil{grid-template-columns:repeat(5,1fr)}}
  table.av-t{width:100%;border-collapse:collapse;font-size:.83rem}
  table.av-t th{position:sticky;top:0;background:var(--card);text-align:left;font-size:.7rem;text-transform:uppercase;color:var(--ink-2);padding:6px 6px;border-bottom:2px solid var(--line);white-space:nowrap;z-index:1}
  table.av-t td{padding:5px 6px;border-bottom:1px solid var(--line);vertical-align:middle}
  table.av-t td.d{font-weight:700;white-space:nowrap;font-variant-numeric:tabular-nums}
  table.av-t tr.late td:first-child{box-shadow:inset 3px 0 0 var(--flag-bad)}
  .av-wrap{overflow:auto;max-height:72vh;border:1px solid var(--line);border-radius:12px;background:var(--card)}
  .av-chip{display:inline-flex;flex-direction:column;align-items:center;min-width:58px;border-radius:8px;border:1px solid var(--line);padding:2px 5px;font-size:.7rem;line-height:1.2;background:var(--surface);color:var(--ink-2);cursor:default;font-variant-numeric:tabular-nums}
  .av-chip b{font-size:.74rem;white-space:nowrap}
  .av-chip.can{cursor:pointer}.av-chip.can:hover{outline:2px solid var(--accent,#51a8b1)}
  .av-chip.ok{background:var(--ok-bg);color:var(--ok);border-color:transparent}
  .av-chip.na{background:var(--surface-2);color:var(--ink-3);border-style:dashed}
  .av-chip.late{background:var(--flag-bad-bg);color:var(--flag-bad);border-color:var(--flag-bad);font-weight:700}
  .av-chip.now{background:var(--flag-warn-bg);color:var(--warn);border-color:var(--warn)}
  .av-chip.dev{background:color-mix(in srgb,#a53692 14%,var(--card));color:#a53692;border-color:#a53692}
  .av-tag{display:inline-block;font-size:.66rem;font-weight:800;text-transform:uppercase;padding:2px 7px;border-radius:999px;background:var(--surface-2);color:var(--ink-2);white-space:nowrap}
  .av-tag.late{background:var(--flag-bad-bg);color:var(--flag-bad)}.av-tag.ok{background:var(--ok-bg);color:var(--ok)}.av-tag.now{background:var(--flag-warn-bg);color:var(--warn)}
  .av-leg{display:flex;gap:12px;flex-wrap:wrap;font-size:.76rem;color:var(--ink-2);margin:4px 0 10px;align-items:center}
  .av-leg .av-chip{min-width:0;flex-direction:row;gap:4px}
  .av-steps{display:flex;gap:0;overflow-x:auto;padding:4px 0 10px}
  .av-step{flex:1;min-width:128px;background:var(--card);border:1.5px solid var(--c);border-radius:10px;padding:8px 10px;font-size:.8rem}
  .av-step b{display:block;color:var(--c);font-size:.95rem}.av-step .t{font-weight:700;margin:2px 0}.av-step .x{color:var(--ink-2);font-size:.76rem;line-height:1.35}
  .av-arw{flex:none;width:16px;display:flex;align-items:center;justify-content:center;color:var(--ink-3)}
  .av-note{font-size:.8rem;color:var(--ink-2);background:var(--surface-2);border-radius:10px;padding:9px 12px;margin:0 0 12px}
  .av-sm{font-size:.74rem;color:var(--ink-3)}
  `;
  document.head.appendChild(s);
})();

/* ---------- datas ---------- */
const avD = iso => new Date(iso + 'T12:00:00Z');
const avIso = d => d.toISOString().slice(0, 10);
const avUtil = iso => { const w = avD(iso).getUTCDay(); return w > 0 && w < 6 && !AV_FER.has(iso); };
function avAdd(iso, n) { let d = avD(iso), k = Math.abs(n), s = n < 0 ? -1 : 1; while (k) { d.setUTCDate(d.getUTCDate() + s); if (avUtil(avIso(d))) k--; } return avIso(d); }
const avAddC = (iso, n) => { const d = avD(iso); d.setUTCDate(d.getUTCDate() + n); return avIso(d); };
const avHoje = () => new Date(Date.now() - 108e5).toISOString().slice(0, 10);
const avBr = iso => iso ? iso.slice(8, 10) + '/' + iso.slice(5, 7) : '—';
const avDow = iso => ['dom','seg','ter','qua','qui','sex','sáb'][avD(iso).getUTCDay()];
const avDiff = (a, b) => Math.round((avD(a) - avD(b)) / 864e5);

/* ---------- provas (itens da esteira) ---------- */
function avDiaNaSemana(lista, dia) {
  const w = AV_DOW[dia] || 1;
  return lista.find(x => avD(x).getUTCDay() === w) || lista.find(x => avD(x).getUTCDay() > w) || lista[lista.length - 1];
}
/* reposição: um dia por área (Linguagens, Humanas, Natureza, Matemática). Na 1ª e 2ª séries são 5 dias:
   Natureza tem dois, cada frente no seu dia de aula; as outras áreas ficam nos dias que sobram, na ordem. */
function avRepDia(a, L) {
  if (L.length < 5) return L[Math.min(AV_AREA_I[a.area], L.length - 1)];
  const nat = AV_DATA.atrib.filter(x => x.unidade === a.unidade && x.turma === a.turma && x.area === 'Natureza');
  const wd = fr => { const r = nat.find(x => x.frente === fr); return r ? AV_DOW[r.dia_ae1] : 3; };
  const usados = new Set(), pega = w => { const d = L.find(x => !usados.has(x) && avD(x).getUTCDay() >= w) || L.find(x => !usados.has(x)); usados.add(d); return d; };
  const dA = pega(wd('A')), dB = pega(wd('B')), resto = L.filter(x => !usados.has(x));
  if (a.area === 'Natureza') return a.frente === 'B' ? dB : dA;
  return resto[{Linguagens:0, Humanas:1, 'Matemática':2}[a.area]] || resto[resto.length - 1];
}
function avJanela(o) {
  if (o.tipo === 'FIN') return AV_JAN.F;
  const J = AV_JAN[String(o.tri)]; if (!J) return null;
  if (o.seg === 'T') return J.T;
  return ['AE1','REP1'].includes(o.tipo) ? J.E1 : J.E2;
}
function avBuild() {
  if (AV_ITEMS) return AV_ITEMS;
  const it = [], A = AV_DATA.atrib, segOf = t => t === '3ª série' ? 'T' : (['6º ano','7º ano','8º ano'].includes(t) ? 'F' : 'M');
  const push = (o) => {
    o.id = ['2027', o.tri, o.tipo, o.unidade, o.turma, o.disc].join('|');
    o.seg = segOf(o.turma);
    o.abertas = o.seg === 'F' && ['AE1','REP1','REC','FIN'].includes(o.tipo);
    it.push(o);
  };
  const lab = a => a.disciplina + (a.frente ? ' ' + a.frente : '');
  for (const tri of ['1','2','3']) {
    for (const a of A) {
      const L = AV_DATA.dias[a.turma][tri] || {}, base = {tri: +tri, unidade:a.unidade, turma:a.turma, disc:lab(a), area:a.area, prof:a.professor, rev:a.revisor};
      const pos = L.REP ? avRepDia(a, L.REP) : null;
      if (a.turma !== '3ª série' && L.AE1) push({...base, tipo:'AE1', D: avDiaNaSemana(L.AE1, a.dia_ae1)});
      if (L.AE2) push({...base, tipo:'AE2', D: L.AE2[(a.area === 'Linguagens' || a.area === 'Humanas') ? 0 : 1]});
      if (pos && a.turma !== '3ª série') { push({...base, tipo:'REP1', D: pos}); push({...base, tipo:'REP2', D: pos}); }
      if (pos && a.turma === '3ª série') push({...base, tipo:'REPU', D: pos});
    }
    /* recuperação: disciplinas com frentes têm prova única (5 questões de cada frente) */
    const grp = {};
    for (const a of A) { const k = a.unidade + '|' + a.turma + '|' + a.disciplina; (grp[k] = grp[k] || []).push(a); }
    for (const k in grp) {
      const g = grp[k], a = g[0], L = AV_DATA.dias[a.turma][tri] || {}, LF = AV_DATA.dias[a.turma].F || {};
      const profs = [...new Set(g.map(x => x.professor))].join(' / ');
      const b = {unidade:a.unidade, turma:a.turma, disc:a.disciplina, area:a.area, prof:profs, rev:a.revisor};
      if (L.REC) push({...b, tri: +tri, tipo:'REC', D: L.REC[Math.min(AV_AREA_I[a.area], L.REC.length - 1)]});
      if (tri === '3' && LF.FIN) push({...b, tri: 4, tipo:'FIN', D: LF.FIN[Math.min(AV_AREA_I[a.area], LF.FIN.length - 1)]});
    }
    /* 3ª série: AE1 = Evolucional (só a nota entra no fluxo) */
    for (const un of ['Bessa','Sul']) {
      const L = AV_DATA.dias['3ª série'][tri] || {};
      if (L.EVO) push({tri: +tri, unidade:un, turma:'3ª série', disc:'Simulado Evolucional', area:'', prof:'Evolucional', rev:'', tipo:'EVO', D: L.EVO[1], D1: L.EVO[0]});
    }
  }
  for (const o of it) o.et = avEtapas(o);
  it.sort((a, b) => a.D.localeCompare(b.D) || a.unidade.localeCompare(b.unidade) || a.turma.localeCompare(b.turma, 'pt') || a.disc.localeCompare(b.disc, 'pt'));
  AV_ITEMS = it; return it;
}
function avEtapas(o) {
  const D = o.D, aux = AV_AUX[o.unidade];
  if (o.tipo === 'EVO') {
    const r = avAddC(D, 7), p = avAdd(r, 2);
    return [{k:'resultado', prazo:r, resp:'Evolucional'}, {k:'parametrizacao', prazo:p, resp:'Arthur Lira'}, {k:'notas', prazo:avAdd(p, 2), resp:aux}];
  }
  const corr = o.abertas ? avAddC(D, 7) : avAdd(D, 2), J = avJanela(o), W = J[1];
  /* depois da janela: 5 dias úteis para cada etapa; se não couber até 10 dias úteis antes da prova,
     as 3 etapas dividem igualmente os dias úteis entre o fim da janela e a véspera da prova (no máximo 5 cada) */
  let pz = [avAdd(W, 5), avAdd(W, 10), avAdd(W, 15)];
  if (pz[2] > avAdd(D, -10)) {
    const ds = []; let x = W; while ((x = avAdd(x, 1)) < D) ds.push(x);
    const c = ds.length ? [1, 2, 3].map(k => ds[Math.max(0, Math.round(ds.length * k / 3) - 1)]) : [W, W, W];
    const pz2 = c.map((x, i) => x < pz[i] ? x : pz[i]);   /* nunca mais de 5 dias úteis por etapa */
    o.comprimido = pz2.some((x, i) => x !== pz[i]); pz = pz2;
  }
  o.jan = J;
  return [
    {k:'elaboracao', prazo:W, resp:o.prof},
    {k:'revisao', prazo:pz[0], resp:o.rev},
    {k:'edicao', prazo:pz[1], resp:o.prof},
    {k:'config', prazo:pz[2], resp:aux},
    {k:'gabarito', prazo:D, resp:aux},
    {k:'digitalizacao', prazo:avAdd(D, 2), resp:aux},
    {k:'correcao', prazo:corr, resp:o.abertas ? o.prof : 'Plataforma (objetivas)'},
    {k:'validacao', prazo:o.abertas ? avAdd(corr, 1) : avAdd(D, 3), resp:o.prof},
    {k:'notas', prazo:o.abertas ? avAdd(corr, 2) : avAdd(D, 4), resp:aux}];
}

/* ---------- situação de cada etapa ---------- */
const avSt = (i, e) => (AV && AV.S[i] && AV.S[i][e]) || null;
function avEstado(o) {
  const hoje = avHoje(), res = {};
  let atual = null, atraso = false;
  for (const e of o.et) {
    let s = avSt(o.id, e.k), cls, txt;
    if (e.k === 'edicao' && !s) { const r = avSt(o.id, 'revisao'); if (r && r.s === 'feito') s = {s:'na', auto:true}; }
    if (e.k === 'correcao' && !o.abertas && !s) { const dg = avSt(o.id, 'digitalizacao'); if (dg && dg.s === 'feito') s = {s:'feito', d:dg.d, auto:true}; }
    if (e.k === 'revisao' && s && s.s === 'devolvido') { cls = 'dev'; txt = 'devolvida'; }
    else if (s && s.s === 'feito') { cls = 'ok'; txt = '✓ ' + avBr(s.d); }
    else if (s && s.s === 'na') { cls = 'na'; txt = 'não se aplica'; }
    else if (hoje > e.prazo) { cls = 'late'; txt = avDiff(hoje, e.prazo) + 'd atraso'; atraso = true; }
    else { cls = atual ? 'wait' : 'now'; txt = 'até ' + avBr(e.prazo); }
    if (!atual && cls !== 'ok' && cls !== 'na') atual = e.k;
    res[e.k] = {cls, txt, s, e};
  }
  return {res, atual, atraso, fim: !atual};
}
function avPode(k, o) {
  const m = AV && AV.me; if (!m) return false;
  if (k === 'correcao' && !o.abertas) return false;
  if (m.papel === 'admin') return true;
  if (m.papel === 'supervisao_geral') return k !== 'parametrizacao';
  if (m.papel === 'aux_supervisao') return ['config','gabarito','digitalizacao','notas'].includes(k) && (!m.unidade || m.unidade === o.unidade);
  return false;
}

/* ---------- carga ---------- */
function loadAval(force) {
  if (AV_PROMISE && !force) return AV_PROMISE;
  AV_PROMISE = (async () => {
    try { avSet(await rpc('aval_dados')); AV_ERR = ''; }
    catch (e) { AV_ERR = e.message || String(e); AV = null; }
    return AV;
  })();
  return AV_PROMISE;
}
function avSet(j) {
  const S = {};
  for (const r of (j.status || [])) (S[r.i] = S[r.i] || {})[r.e] = r;
  AV = {me: j.me, S};
}

/* ---------- filtros ---------- */
function avFiltrar(opts = {}) {
  const its = avBuild();
  return its.filter(o => UNITS.includes(o.unidade)
    && (avState.uni === 'Todas' || o.unidade === avState.uni)
    && (avState.turma === 'Todas' || o.turma === avState.turma)
    && (opts.semTipo || avState.tipo === 'Todas' || o.tipo === avState.tipo || (avState.tipo === 'AE1' && o.tipo === 'EVO'))
    && (opts.semTri || !avState.tri || o.tri === avState.tri)
    && (!avState.q || (o.prof + ' ' + o.disc + ' ' + o.rev).toLowerCase().includes(avState.q.toLowerCase())));
}
function avFiltros(root) {
  if (!avState.tri) { const h = avHoje(), prox = avBuild().find(o => o.D >= h); avState.tri = prox ? prox.tri : 1; }
  if (UNITS.length === 1) avState.uni = UNITS[0];
  const turmas = ['6º ano','7º ano','8º ano','9º ano','1ª série','2ª série','3ª série'].filter(t => avBuild().some(o => o.turma === t && UNITS.includes(o.unidade) && (avState.uni === 'Todas' || o.unidade === avState.uni)));
  const f = el('div', {class:'av-filt noprint'});
  const opt = (v, l, cur) => `<option value="${esc(v)}"${String(v) === String(cur) ? ' selected' : ''}>${esc(l)}</option>`;
  f.innerHTML = `
    <label>Unidade<select id="avU"${UNITS.length === 1 ? ' disabled' : ''}>${UNITS.length > 1 ? opt('Todas', 'Bessa e Sul', avState.uni) : ''}${UNITS.map(u => opt(u, 'Habilis ' + u, avState.uni)).join('')}</select></label>
    <label>Turma<select id="avT">${opt('Todas', 'Todas', avState.turma)}${turmas.map(t => opt(t, t, avState.turma)).join('')}</select></label>
    <label>Avaliação<select id="avA">${opt('Todas', 'Todas', avState.tipo)}${AV_TIPOS.map(([k, n]) => opt(k, n, avState.tipo)).join('')}</select></label>
    <label>Trimestre<select id="avR">${opt(0, 'Ano todo', avState.tri)}${[1,2,3].map(t => opt(t, t + 'º trimestre', avState.tri)).join('')}${opt(4, 'Provas finais', avState.tri)}</select></label>
    <label>Situação<select id="avS">${[['Todas','Todas'],['late','Com atraso'],['andamento','Em andamento'],['fim','Concluídas']].map(([k, n]) => opt(k, n, avState.sit)).join('')}</select></label>
    <label>Professor ou disciplina<input id="avQ" value="${esc(avState.q)}" placeholder="buscar…"></label>`;
  root.appendChild(f);
  const on = (id, fn) => f.querySelector(id).onchange = e => { fn(e.target.value); avState.pag = 0; render(); };
  on('#avU', v => { avState.uni = v; avState.turma = 'Todas'; });
  on('#avT', v => avState.turma = v); on('#avA', v => avState.tipo = v); on('#avR', v => avState.tri = +v || 0); on('#avS', v => avState.sit = v);
  on('#avQ', v => avState.q = v.trim());
}
const avSitOk = (st) => avState.sit === 'Todas' || (avState.sit === 'late' && st.atraso) || (avState.sit === 'fim' && st.fim) || (avState.sit === 'andamento' && !st.fim && !st.atraso);

/* ---------- app ---------- */
function tabAvaliacoes(root) {
  if (!AV) {
    root.appendChild(el('div', {class:'notice'}, AV_ERR ? 'Não foi possível carregar o app Avaliações: ' + esc(AV_ERR) : 'Carregando as avaliações…'));
    loadAval().then(() => { if (state.tab === 'avaliacoes') render(); });
    return;
  }
  const nav = el('div', {class:'av-sub noprint'});
  [['painel','Painel'],['esteira','Esteira das provas'],['pessoas','Responsáveis'],['fluxo','Como funciona']].forEach(([id, lb]) => {
    const b = el('button', {class: avState.sub === id ? 'on' : ''}, lb); b.onclick = () => { avState.sub = id; render(); window.scrollTo(0, 0); }; nav.appendChild(b); });
  root.appendChild(nav);
  if (avState.sub !== 'fluxo') avFiltros(root);
  ({painel:avPainel, esteira:avEsteira, pessoas:avPessoas, fluxo:avFluxo}[avState.sub] || avPainel)(root);
}

function avPainel(root) {
  const its = avFiltrar(), hoje = avHoje();
  const est = its.map(o => [o, avEstado(o)]).filter(([, st]) => avSitOk(st));
  const late = est.filter(([, st]) => st.atraso), fim = est.filter(([, st]) => st.fim);
  const em7 = avAdd(hoje, 5);
  const prox = est.filter(([o, st]) => !st.fim && Object.values(st.res).some(r => (r.cls === 'now' || r.cls === 'wait') && r.e.prazo >= hoje && r.e.prazo <= em7));
  const provas = new Set(est.map(([o]) => o.D)).size;
  root.appendChild(el('div', {class:'av-note'}, `<b>Lize:</b> os status ainda são marcados aqui no app. O favorito "Atualizar Lize" passa a preencher elaboração, revisão, impressão e correção automaticamente assim que os cadernos de 2027 forem criados na plataforma. Prazos calculados do Calendário 2027 e dos Horários 2027.`));
  const k = el('div', {class:'av-kpis'});
  k.innerHTML = `
    <div class="av-kpi" style="--c:#51a8b1"><div class="k">Provas no filtro</div><div class="v">${est.length}</div><div class="s">disciplinas × turmas, em ${provas} datas</div></div>
    <div class="av-kpi" style="--c:#c0392b"><div class="k">Com atraso</div><div class="v" style="color:var(--flag-bad)">${late.length}</div><div class="s">alguma etapa passou do prazo</div></div>
    <div class="av-kpi" style="--c:#fbb030"><div class="k">Prazos nos próximos 5 dias úteis</div><div class="v">${prox.length}</div><div class="s">até ${avBr(em7)}</div></div>
    <div class="av-kpi" style="--c:#0b7a3e"><div class="k">Concluídas</div><div class="v" style="color:var(--ok)">${fim.length}</div><div class="s">notas lançadas na Active</div></div>`;
  root.appendChild(k);
  /* esteira: onde está cada prova */
  root.appendChild(el('h3', {}, 'Onde estão as provas agora'));
  root.appendChild(el('p', {class:'hint'}, 'Cada prova conta na primeira etapa que ainda não foi concluída. Clique numa etapa para ver as provas dela.'));
  const normais = est.filter(([o]) => o.tipo !== 'EVO');
  const fun = el('div', {class:'av-funil'}), max = Math.max(1, ...AV_ET.map(([kk]) => normais.filter(([, st]) => st.atual === kk).length));
  AV_ET.forEach(([kk, n]) => {
    const here = normais.filter(([, st]) => st.atual === kk), lt = here.filter(([, st]) => st.res[kk].cls === 'late').length;
    const d = el('div', {class:'f', title: AV_ET_TIP[kk]});
    d.innerHTML = `<div class="t">${n}</div><div class="n">${here.length}</div><div class="l">${lt ? lt + ' atrasada' + (lt > 1 ? 's' : '') : ''}</div><div class="bar"><span style="width:${Math.round(here.length / max * 100)}%"></span></div>`;
    d.onclick = () => { avState.sub = 'esteira'; avState.etapa = kk; render(); };
    fun.appendChild(d);
  });
  root.appendChild(fun);
  root.appendChild(el('p', {class:'av-sm'}, `${normais.filter(([, st]) => st.fim).length} prova(s) com notas na Active. AE1 da 3ª série (Evolucional) acompanhada à parte, na esteira.`));
  const two = el('div', {class:'av-two'});
  /* atrasos */
  const p1 = el('div', {class:'panel'});
  p1.appendChild(el('h3', {style:'margin-top:0'}, `Fora do prazo (${late.length})`));
  const lin = [];
  for (const [o, st] of late) for (const r of Object.values(st.res)) if (r.cls === 'late') lin.push([o, r]);
  lin.sort((a, b) => a[1].e.prazo.localeCompare(b[1].e.prazo));
  p1.innerHTML += lin.length ? `<table class="av-t"><tr><th>Responsável</th><th>Etapa</th><th>Prova</th><th>Prazo</th><th>Atraso</th></tr>${lin.slice(0, 60).map(([o, r]) => `<tr><td><b>${esc(r.e.resp)}</b></td><td>${AV_ET_N[r.e.k]}</td><td>${esc(o.turma)} ${o.unidade} · ${esc(o.disc)} · ${AV_TIPO_N[o.tipo]}</td><td class="d">${avBr(r.e.prazo)}</td><td><span class="av-tag late">${avDiff(hoje, r.e.prazo)} dia(s)</span></td></tr>`).join('')}</table>${lin.length > 60 ? `<p class="av-sm">+ ${lin.length - 60} etapas atrasadas. Veja a esteira completa.</p>` : ''}` : '<p class="hint">Nenhuma etapa fora do prazo neste filtro.</p>';
  two.appendChild(p1);
  /* próximos prazos e provas */
  const p2 = el('div', {class:'panel'});
  const pz = {};
  for (const [o, st] of est) for (const r of Object.values(st.res)) if ((r.cls === 'now' || r.cls === 'wait') && r.e.prazo >= hoje) { const key = r.e.prazo + '|' + r.e.k; (pz[key] = pz[key] || []).push(o); }
  const keys = Object.keys(pz).sort().slice(0, 12);
  p2.appendChild(el('h3', {style:'margin-top:0'}, 'Próximos prazos'));
  p2.innerHTML += keys.length ? `<table class="av-t"><tr><th>Até</th><th>Etapa</th><th>Provas</th><th>Responsáveis</th></tr>${keys.map(kk => { const [d, e] = kk.split('|'), os = pz[kk]; const resp = [...new Set(os.map(o => o.et.find(x => x.k === e).resp))]; return `<tr><td class="d">${avDow(d)} ${avBr(d)}</td><td>${AV_ET_N[e]}</td><td>${os.length} · ${[...new Set(os.map(o => AV_TIPO_N[o.tipo]))].join(', ')}</td><td>${esc(resp.slice(0, 4).join(', '))}${resp.length > 4 ? ' +' + (resp.length - 4) : ''}</td></tr>`; }).join('')}</table>` : '<p class="hint">Nenhum prazo pendente neste filtro.</p>';
  const datas = [...new Set(est.filter(([o]) => o.D >= hoje).map(([o]) => o.D))].sort().slice(0, 8);
  p2.innerHTML += `<h3>Próximas provas</h3>` + (datas.length ? `<table class="av-t"><tr><th>Data</th><th>Avaliação</th><th>Turmas</th><th>Disciplinas</th></tr>${datas.map(d => { const os = est.filter(([o]) => o.D === d).map(([o]) => o); return `<tr><td class="d">${avDow(d)} ${avBr(d)}</td><td>${[...new Set(os.map(o => AV_TIPO_N[o.tipo]))].join(', ')}</td><td>${[...new Set(os.map(o => o.turma.replace(' série', 'ª').replace('ªª', 'ª').replace(' ano', 'º').replace('ºº', 'º') + ' ' + o.unidade[0]))].join(', ')}</td><td>${os.length}</td></tr>`; }).join('')}</table>` : '<p class="hint">Sem provas futuras neste filtro.</p>');
  two.appendChild(p2);
  root.appendChild(two);
}

function avEsteira(root) {
  let its = avFiltrar().map(o => [o, avEstado(o)]).filter(([, st]) => avSitOk(st));
  if (avState.etapa) {
    const k = avState.etapa;
    its = its.filter(([, st]) => st.atual === k);
    const b = el('p', {class:'hint'}, `Mostrando só as provas que estão na etapa <b>${AV_ET_N[k]}</b>. <a href="#" id="avLimpaEt">Mostrar todas</a>`);
    root.appendChild(b); b.querySelector('#avLimpaEt').onclick = ev => { ev.preventDefault(); avState.etapa = null; render(); };
  }
  root.appendChild(el('div', {class:'av-leg'}, `<span class="av-chip ok">✓ feito</span><span class="av-chip now">etapa atual</span><span class="av-chip late">atrasada</span><span class="av-chip dev">devolvida ao professor</span><span class="av-chip na">não se aplica</span><span class="av-chip">ainda não começou</span>${(AV.me && ['admin','supervisao_geral','aux_supervisao'].includes(AV.me.papel)) ? '<span>· clique numa etapa para marcar</span>' : '<span>· acesso de leitura</span>'}`));
  const PG = 250, tot = its.length, ini = avState.pag * PG;
  const w = el('div', {class:'av-wrap'});
  const head = `<tr><th>Data</th><th>Turma</th><th>Avaliação</th><th>Disciplina</th><th>Professor</th>${AV_ET.map(([k, n]) => `<th title="${esc(AV_ET_TIP[k])}">${n}</th>`).join('')}</tr>`;
  const rows = its.slice(ini, ini + PG).map(([o, st]) => {
    const cells = o.tipo === 'EVO'
      ? `<td colspan="9"><span class="av-sm">Simulado da Evolucional (dias ${avBr(o.D1)} e ${avBr(o.D)}): </span>${AV_ET_EVO.map(([k]) => avChip(o, st.res[k])).join(' ')}</td>`
      : AV_ET.map(([k]) => `<td>${avChip(o, st.res[k])}</td>`).join('');
    return `<tr class="${st.atraso ? 'late' : ''}"><td class="d">${avDow(o.D)} ${avBr(o.D)}</td><td>${esc(o.turma)} <span class="av-sm">${o.unidade}</span></td><td>${AV_TIPO_N[o.tipo]} <span class="av-sm">${o.tri === 4 ? '' : o.tri + 'º tri'}</span></td><td><b>${esc(o.disc)}</b></td><td>${esc(o.prof)}</td>${cells}</tr>`;
  }).join('');
  w.innerHTML = `<table class="av-t">${head}${rows || '<tr><td colspan="15"><p class="hint">Nenhuma prova neste filtro.</p></td></tr>'}</table>`;
  root.appendChild(w);
  if (tot > PG) {
    const pg = el('div', {class:'av-sub noprint', style:'margin-top:10px'});
    for (let p = 0; p * PG < tot; p++) { const b = el('button', {class: p === avState.pag ? 'on' : ''}, `${p * PG + 1}–${Math.min(tot, (p + 1) * PG)}`); b.onclick = () => { avState.pag = p; render(); }; pg.appendChild(b); }
    root.appendChild(pg);
  }
  w.querySelectorAll('.av-chip.can').forEach(c => c.onclick = () => avModal(c.dataset.i, c.dataset.e));
}
function avChip(o, r) {
  if (!r) return '';
  const can = avPode(r.e.k, o) && !(r.s && r.s.auto);
  const t = `${AV_ET_N[r.e.k]} · ${r.e.k === 'elaboracao' && o.jan ? 'janela ' + avBr(o.jan[0]) + '–' + avBr(o.jan[1]) : 'prazo ' + avBr(r.e.prazo)} · ${r.e.resp}` + (o.comprimido && ['revisao','edicao','config'].includes(r.e.k) ? ' · prazo comprimido (pouco tempo entre a janela e a prova)' : '') + (r.s && r.s.p ? ` · marcado por ${r.s.p}` : '') + (r.s && r.s.o ? ` · ${r.s.o}` : '') + (r.s && r.s.auto ? ' · automático' : '');
  return `<span class="av-chip ${r.cls}${can ? ' can' : ''}" data-i="${esc(o.id)}" data-e="${r.e.k}" title="${esc(t)}"><b>${esc(r.txt)}</b>${r.cls === 'ok' || r.cls === 'na' || r.cls === 'dev' ? '' : esc(r.e.resp.split(' ')[0])}</span>`;
}
function avModal(id, k) {
  const o = avBuild().find(x => x.id === id); if (!o) return;
  const s = avSt(id, k), e = o.et.find(x => x.k === k);
  const ops = k === 'revisao' ? [['feito','Aprovada sem ajustes'],['devolvido','Devolvida ao professor para edição']] : [['feito','Concluída'],['na','Não se aplica']];
  const bg = el('div', {class:'modal-bg'});
  bg.innerHTML = `<div class="modal" style="width:min(480px,94vw)">
    <h3 style="margin-top:0">${AV_ET_N[k]}</h3>
    <p class="hint">${esc(o.turma)} · Habilis ${o.unidade} · ${esc(o.disc)} · ${AV_TIPO_N[o.tipo]}${o.tri === 4 ? '' : ' do ' + o.tri + 'º tri'}${o.jan ? ' · janela de envio ' + avBr(o.jan[0]) + '–' + avBr(o.jan[1]) : ''}<br>Prova em ${avDow(o.D)} ${avBr(o.D)} · prazo desta etapa: <b>${avBr(e.prazo)}</b> · responsável: ${esc(e.resp)}</p>
    ${s ? `<p class="av-sm">Marcado como "${s.s === 'feito' ? 'concluído' : s.s === 'na' ? 'não se aplica' : 'devolvido'}" em ${avBr(s.d)}${s.p ? ' por ' + esc(s.p) : ''}.</p>` : ''}
    <div class="ol-form" style="grid-template-columns:1fr 1fr">
      <label>Situação<select id="avMs">${ops.map(([v, n]) => `<option value="${v}"${s && s.s === v ? ' selected' : ''}>${n}</option>`).join('')}</select></label>
      <label>Data<input id="avMd" type="date" value="${(s && s.d) || avHoje()}"></label>
      <label style="grid-column:1/-1">Observação<input id="avMo" value="${esc((s && s.o) || '')}" placeholder="opcional"></label>
    </div>
    <div class="msg" id="avMm" style="margin-top:8px;font-size:.85rem"></div>
    <div class="row" style="margin-top:14px;display:flex;gap:8px;flex-wrap:wrap">
      <button class="primary" id="avMok">Salvar</button>${s ? '<button class="ghost" id="avMdel">Desmarcar</button>' : ''}<span style="flex:1"></span><button class="ghost" id="avMx">Cancelar</button></div></div>`;
  document.body.appendChild(bg);
  const go = async (sit) => {
    const m = bg.querySelector('#avMm'); m.textContent = 'Salvando…';
    try { avSet(await rpc('aval_marcar', {p_item: id, p_etapa: k, p_situacao: sit, p_data: bg.querySelector('#avMd').value || null, p_obs: bg.querySelector('#avMo').value})); bg.remove(); render(); }
    catch (err) { m.textContent = err.message; m.style.color = 'var(--flag-bad)'; }
  };
  bg.querySelector('#avMok').onclick = () => go(bg.querySelector('#avMs').value);
  if (s) bg.querySelector('#avMdel').onclick = () => go(null);
  bg.querySelector('#avMx').onclick = () => bg.remove();
  bg.onclick = ev => { if (ev.target === bg) bg.remove(); };
}

function avPessoas(root) {
  const its = avFiltrar().map(o => [o, avEstado(o)]), hoje = avHoje(), P = {};
  for (const [o, st] of its) for (const r of Object.values(st.res)) {
    for (const nome of r.e.resp.split(' / ')) {
      if (nome === 'Plataforma (objetivas)' || nome === 'Evolucional') continue;
      const p = P[nome] = P[nome] || {nome, tot:0, ok:0, late:0, prox:null, et:new Set()};
      p.tot++; p.et.add(AV_ET_N[r.e.k]);
      if (r.cls === 'ok' || r.cls === 'na' || r.cls === 'dev') p.ok++;
      else if (r.cls === 'late') p.late++;
      else if (r.e.prazo >= hoje && (!p.prox || r.e.prazo < p.prox)) p.prox = r.e.prazo;
    }
  }
  const L = Object.values(P).sort((a, b) => b.late - a.late || (a.prox || '9').localeCompare(b.prox || '9') || a.nome.localeCompare(b.nome, 'pt'));
  root.appendChild(el('p', {class:'hint'}, 'Cada linha soma as tarefas da pessoa nas provas do filtro (uma tarefa = uma etapa de uma prova). Quem tem atraso aparece primeiro.'));
  const w = el('div', {class:'av-wrap'});
  w.innerHTML = `<table class="av-t"><tr><th>Responsável</th><th>Etapas</th><th>Tarefas</th><th>Concluídas</th><th>Atrasadas</th><th>Próximo prazo</th></tr>${L.map(p => `<tr class="${p.late ? 'late' : ''}"><td><b>${esc(p.nome)}</b></td><td class="av-sm">${[...p.et].join(', ')}</td><td>${p.tot}</td><td>${p.ok}</td><td>${p.late ? `<span class="av-tag late">${p.late}</span>` : '0'}</td><td class="d">${p.prox ? avDow(p.prox) + ' ' + avBr(p.prox) : '—'}</td></tr>`).join('')}</table>`;
  root.appendChild(w);
}

function avFluxo(root) {
  const step = (c, w, t, x) => `<div class="av-step" style="--c:${c}"><b>${w}</b><div class="t">${t}</div><div class="x">${x}</div></div>`;
  const arw = '<div class="av-arw">›</div>';
  root.appendChild(el('p', {class:'hint'}, 'Prazos em <b>dias úteis</b> (segunda a sexta, sem feriados, recessos e as férias de julho). O envio acontece em janelas fixas; as etapas seguintes contam a partir do fim da janela.'));
  root.appendChild(el('h3', {}, 'Pré-prova'));
  root.appendChild(el('div', {class:'av-steps'}, [
    step('#d98f12', 'Janela', 'Envio', 'Professor envia a prova na Lize, com gabarito comentado. O modelo do caderno sai da importação, com o padrão de impressão (sem diagramação).'),
    step('#a53692', '+5 úteis', 'Revisão', 'Rafhael (Linguagens e Humanas), Emilly (Natureza), Arthur (Matemática). Imagens ou textos ilegíveis: rejeitar aqui.'),
    step('#c26a1c', '+5 úteis', 'Edição', 'Professor ajusta o que voltou da revisão.'),
    step('#2f8a93', '+5 úteis', 'Configuração técnica', 'Auxiliares: aplicação, malote, cartões-resposta e impressão. Prova pronta.')].join(arw)));
  root.appendChild(el('p', {class:'av-sm'}, 'Quando a prova vem logo depois da janela (ex.: AE1 do 1º trimestre), as três etapas dividem igualmente os dias úteis até a véspera da prova, sem passar de 5 dias úteis cada.'));
  const J = (j) => avBr(j[0]) + ' a ' + avBr(j[1]);
  const tab = el('div', {class:'panel'});
  tab.innerHTML = `<h3 style="margin-top:0">Janelas de envio 2027</h3><table class="av-t"><tr><th>Trimestre</th><th>6º ano à 2ª série · 1ª etapa<br><span class="av-sm">AE1 e reposição de AE1</span></th><th>6º ano à 2ª série · 2ª etapa<br><span class="av-sm">AE2, reposição de AE2 e recuperação</span></th><th>3ª série · etapa única<br><span class="av-sm">AE2, Reposição Unificada e recuperação</span></th></tr>
    ${['1','2','3'].map(t => `<tr><td><b>${t}º trimestre</b></td><td class="d">${J(AV_JAN[t].E1)}</td><td class="d">${J(AV_JAN[t].E2)}</td><td class="d">${J(AV_JAN[t].T)}</td></tr>`).join('')}
    <tr><td><b>Provas finais</b></td><td class="d" colspan="3">${J(AV_JAN.F)} · todas as turmas</td></tr></table>`;
  root.appendChild(tab);
  root.appendChild(el('h3', {}, 'Pós-prova'));
  root.appendChild(el('div', {class:'av-steps'}, [
    step('#3a3a40', 'D · 18h', 'Gabarito', 'Gabarito comentado liberado aos alunos na Lize.'),
    step('#2f8a93', 'D+2', 'Digitalização', 'Auxiliares digitalizam, fazem upload e validam as páginas. Recursos dos alunos até D+2.'),
    step('#a53692', 'D+2', 'Correção', 'Objetivas pela plataforma. 6º–8º (AE1, reposição de AE1, recuperação e final): abertas corrigidas pelos professores na Lize em até 7 dias corridos.'),
    step('#d98f12', 'D+3', 'Validação de recursos', 'Depois da conferência dos gabaritos, os professores analisam os recursos e corrigem o gabarito (6º–8º: 1 dia útil depois da correção).'),
    step('#0b7a3e', 'D+4', 'Notas na Active', 'Auxiliares extraem os dados da Lize e lançam (6º–8º: 2 dias úteis depois da correção).')].join(arw)));
  root.appendChild(el('h3', {}, '3ª série · AE1 = Evolucional'));
  root.appendChild(el('div', {class:'av-steps'}, [
    step('#3a3a40', '2º dia + 7', 'Resultado', 'A Evolucional divulga 7 dias corridos depois do 2º dia.'),
    step('#a53692', '+2 úteis', 'Parametrização', 'Direção de Desempenho calcula a nota.'),
    step('#0b7a3e', '+2 úteis', 'Notas na Active', 'Auxiliares de supervisão lançam.')].join(arw)));
  root.appendChild(el('div', {class:'av-note'}, `<b>Dia de cada prova.</b> AE1, reposições, recuperação e finais: na semana do calendário. A AE1 é à tarde, no dia da aula do professor (Matemática do 6º–8º na sexta). Reposição, recuperação e finais: um dia por área (1º Linguagens, 2º Humanas, 3º Natureza, 4º Matemática). Na reposição da 1ª e 2ª séries são 5 dias: Natureza tem dois, cada frente no seu dia de aula. Na 3ª série a reposição é única (Reposição Unificada). AE2: sextas, Linguagens e Humanas no 1º dia, Natureza e Matemática no 2º. Finais: mesmo formato da recuperação. Sem prova: Redação (terá app próprio; a redação semanal poderá ser uma avaliação aberta na Lize), Produção Textual Assistida, Escola da Inteligência, Educação Física, Empreendedorismo, Educação Digital e Revisão de Física.`));
  root.appendChild(el('div', {class:'av-note'}, `<b>Quem marca cada etapa.</b> Direção de Desempenho: todas. Supervisão (Rafhael e Emilly): envio, revisão, edição, gabarito, correção e validação de recursos (e as demais quando preciso). Auxiliares (Lorenna e Taciana): configuração técnica, gabarito, digitalização e notas na Active. Direção das unidades: só consulta. Na Lize não há separação por unidade (as auxiliares veem as duas e usam os filtros); a divisão por unidade existe só aqui no Painel. Quando a revisão é aprovada sem ajustes, a edição sai como "não se aplica"; nas provas só objetivas, a correção é marcada sozinha junto com a digitalização.`));
}
