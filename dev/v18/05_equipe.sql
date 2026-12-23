insert into public.as_equipe(cod,nome,unidade,series,turnos) values
('B1','Mariana','Bessa',array['9º ano'],'[{"dia": 1, "ini": "14:30", "sala": 3, "blocos": [["9º ano", 8]]}, {"dia": 2, "ini": "14:30", "sala": 1, "blocos": [["9º ano", 7]]}]'),
('B2','Contratação 1','Bessa',array['9º ano'],'[{"dia": 1, "ini": "14:30", "sala": 4, "blocos": [["9º ano", 8]]}, {"dia": 2, "ini": "14:30", "sala": 2, "blocos": [["9º ano", 7]]}]'),
('B3','Contratação 2','Bessa',array['9º ano','1ª série'],'[{"dia": 1, "ini": "14:30", "sala": 5, "blocos": [["9º ano", 3], ["1ª série", 5]]}, {"dia": 2, "ini": "14:30", "sala": 3, "blocos": [["9º ano", 7]]}]'),
('B4','Andressa','Bessa',array['1ª série'],'[{"dia": 4, "ini": "14:30", "sala": 1, "blocos": [["1ª série", 8]]}, {"dia": 5, "ini": "14:30", "sala": 1, "blocos": [["1ª série", 7]]}]'),
('B5','Contratação 3','Bessa',array['1ª série'],'[{"dia": 4, "ini": "14:30", "sala": 2, "blocos": [["1ª série", 8]]}, {"dia": 5, "ini": "14:30", "sala": 2, "blocos": [["1ª série", 7]]}]'),
('B6','Contratação 4','Bessa',array['1ª série','2ª série'],'[{"dia": 4, "ini": "14:30", "sala": 3, "blocos": [["1ª série", 6], ["2ª série", 2]]}, {"dia": 5, "ini": "14:30", "sala": 3, "blocos": [["2ª série", 7]]}]'),
('B7','Maria Luiza','Bessa',array['2ª série'],'[{"dia": 4, "ini": "14:30", "sala": 4, "blocos": [["2ª série", 8]]}, {"dia": 5, "ini": "14:30", "sala": 4, "blocos": [["2ª série", 7]]}]'),
('B8','Contratação 5','Bessa',array['2ª série'],'[{"dia": 4, "ini": "14:30", "sala": 5, "blocos": [["2ª série", 8]]}, {"dia": 5, "ini": "14:30", "sala": 5, "blocos": [["2ª série", 7]]}]'),
('B9','Rafaela','Bessa',array['3ª série','2ª série'],'[{"dia": 3, "ini": "16:50", "sala": 6, "blocos": [["3ª série", 7]]}, {"dia": 4, "ini": "14:30", "sala": 6, "blocos": [["2ª série", 5], ["3ª série", 3]]}]'),
('B10','Amanda','Bessa',array['3ª série'],'[{"dia": 2, "ini": "16:40", "sala": 4, "blocos": [["3ª série", 8]]}, {"dia": 3, "ini": "14:30", "sala": 6, "blocos": [["3ª série", 7]]}]'),
('B11','Pedro','Bessa',array['3ª série'],'[{"dia": 2, "ini": "16:40", "sala": 5, "blocos": [["3ª série", 8]]}, {"dia": 3, "ini": "14:30", "sala": 7, "blocos": [["3ª série", 7]]}]'),
('S1','Contratação 6','Sul',array['9º ano','1ª série'],'[{"dia": 3, "ini": "14:30", "blocos": [["9º ano", 4], ["1ª série", 3]]}, {"dia": 4, "ini": "14:30", "blocos": [["9º ano", 3], ["1ª série", 4]]}]'),
('S2','Contratação 7','Sul',array['1ª série','2ª série'],'[{"dia": 4, "ini": "14:30", "blocos": [["1ª série", 3], ["2ª série", 4]]}, {"dia": 5, "ini": "14:30", "blocos": [["1ª série", 2], ["2ª série", 5]]}]'),
('S3','Contratação 8 ou Samuel','Sul',array['2ª série','3ª série'],'[{"dia": 3, "ini": "15:00", "blocos": [["3ª série", 7]]}, {"dia": 4, "ini": "15:00", "blocos": [["2ª série", 3], ["3ª série", 4]]}]')
on conflict (cod) do nothing;
update public.painel_usuarios set apps=array_append(apps,'laboratorio'), atualizado_em=now() where login='arthur' and not 'laboratorio'=any(apps);
update public.painel_usuarios set apps=array_append(apps,'atestados'), atualizado_em=now() where login='arthur' and not 'atestados'=any(apps);
update public.painel_usuarios set apps=array_append(apps,'assessoria'), atualizado_em=now() where login='arthur' and not 'assessoria'=any(apps);
update public.painel_usuarios set apps=array_append(apps,'laboratorio'), atualizado_em=now() where login='taciana' and not 'laboratorio'=any(apps);
update public.painel_usuarios set apps=array_append(apps,'atestados'), atualizado_em=now() where login='taciana' and not 'atestados'=any(apps);
update public.painel_usuarios set apps=array_append(apps,'atestados'), atualizado_em=now() where login='lais' and not 'atestados'=any(apps);
update public.painel_usuarios set apps=array_append(apps,'assessoria'), atualizado_em=now() where login='emilly' and not 'assessoria'=any(apps);
