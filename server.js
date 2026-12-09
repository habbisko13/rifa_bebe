require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');

const app = express();
app.use(cors());
app.use(express.json());

const PORT = process.env.PORT || 3000;

const numeroSchema = new mongoose.Schema({
  numero: { type: Number, required: true, unique: true },
  name: { type: String, required: true },
  phone: { type: String, default: '' },
  status: { type: String, enum: ['Pendente', 'Pago'], default: 'Pendente' }
});

const NumeroRifa = mongoose.model('NumeroRifa', numeroSchema, 'rifa_numeros');

mongoose.connect(process.env.MONGO_URI)
  .then(() => console.log('Conectado ao MongoDB!'))
  .catch((err) => console.error('Erro MongoDB:', err));

app.get('/api/numeros', async (req, res) => {
  try {
    const docs = await NumeroRifa.find({});
    const mapa = {};
    docs.forEach((d) => {
      mapa[d.numero] = { name: d.name, phone: d.phone, status: d.status };
    });
    res.json(mapa);
  } catch (e) {
    res.status(500).json({ error: 'Erro ao buscar números.' });
  }
});

app.post('/api/reservar', async (req, res) => {
  try {
    const { numeros, name, phone, status = 'Pendente' } = req.body;
    if (!Array.isArray(numeros) || !numeros.length || !name) {
      return res.status(400).json({ error: 'Dados inválidos.' });
    }
    const ocupados = await NumeroRifa.find({ numero: { $in: numeros } });
    if (ocupados.length > 0) {
      return res.status(409).json({ error: 'Alguns números já estão ocupados.' });
    }
    const ops = numeros.map((n) => ({
      updateOne: {
        filter: { numero: Number(n) },
        update: { $set: { numero: Number(n), name, phone, status } },
        upsert: true
      }
    }));
    await NumeroRifa.bulkWrite(ops);
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: 'Erro ao reservar.' });
  }
});

app.patch('/api/numeros/:numero/status', async (req, res) => {
  try {
    const atual = await NumeroRifa.findOne({ numero: Number(req.params.numero) });
    if (!atual) return res.status(404).json({ error: 'Não encontrado.' });
    atual.status = req.body.status || (atual.status === 'Pago' ? 'Pendente' : 'Pago');
    await atual.save();
    res.json({ ok: true, status: atual.status });
  } catch (e) {
    res.status(500).json({ error: 'Erro ao atualizar.' });
  }
});

app.delete('/api/numeros/:numero', async (req, res) => {
  try {
    await NumeroRifa.deleteOne({ numero: Number(req.params.numero) });
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: 'Erro ao liberar.' });
  }
});

app.listen(PORT, () => console.log('API rodando na porta ' + PORT));
