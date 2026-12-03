import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import TiendaApi from '../components/TiendaApi.jsx'
import { solicitarApi } from '../services/api.js'
vi.mock('../services/api.js',()=>({solicitarApi:vi.fn()}))
const p={id:1,codigo:'POL001',nombre:'Polera',categoria:'Poleras',descripcion:'Prueba',precio:1000,stock:5,imagenUrl:'img/polera.png'}

Object.defineProperty(window, 'matchMedia', {
  writable: true,
  configurable: true,
  value: (query) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => false,
  }),
})

beforeEach(()=>vi.resetAllMocks())
describe('TiendaApi',()=>{
  it('carga desde la API y agrega un artículo al carrito remoto',async()=>{
    solicitarApi.mockImplementation(async (ruta,op)=>{
      if(ruta==='/api/v1/productos')return [p]
      if(ruta==='/api/v1/carrito')return {items:[]}
      if(ruta==='/api/v1/carrito/items')return {items:[{productoId:1,nombre:'Polera',precio:1000,cantidad:1,stockDisponible:5,subtotal:1000}]}
      throw new Error('Ruta inesperada')
    })
    render(<TiendaApi/>)
    await screen.findByRole('heading',{name:'Polera'})
    fireEvent.click(screen.getByRole('button',{name:'Agregar'}))
    await screen.findByText('Producto agregado al carrito.')
    expect(solicitarApi).toHaveBeenCalledWith('/api/v1/carrito/items',{metodo:'POST',datos:{productoId:1,cantidad:1}})
  })
  it('informa un fallo de catálogo sin recuperar productos locales',async()=>{
    solicitarApi.mockRejectedValue(new Error('Servidor no disponible'))
    render(<TiendaApi/>)
    await waitFor(()=>expect(screen.getByRole('alert')).toHaveTextContent('Servidor no disponible'))
    expect(screen.queryByRole('article')).not.toBeInTheDocument()
  })
})
