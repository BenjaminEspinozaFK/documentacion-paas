import { defineConfig } from 'vitepress';

// Anclas de los títulos como las genera GitHub ("¿Qué es?" → "qué-es"), para
// que los enlaces `#...` de los .md funcionen igual en GitHub y en el sitio.
const githubSlug = (text: string) =>
	text
		.trim()
		.toLowerCase()
		.replace(/[^\p{L}\p{N}\s_-]/gu, '')
		.replace(/\s/g, '-');

// Sitio de la documentación (VitePress). Los textos son los mismos .md de la
// carpeta: se leen igual en GitHub que en el sitio.
//
// `BASE` es la ruta donde se publica. En GitHub Pages es /<nombre-del-repo>/
// (lo define el workflow); en local, la raíz.
export default defineConfig({
	lang: 'es',
	title: 'paas',
	description: 'Cómo desplegar aplicaciones en paas, paso a paso',
	base: process.env.BASE ?? '/',
	cleanUrls: true,
	lastUpdated: true,

	// El README.md es la portada del sitio.
	rewrites: { 'README.md': 'index.md' },
	srcExclude: ['node_modules/**'],

	markdown: {
		anchor: { slugify: githubSlug },
		headers: { slugify: githubSlug }
	},

	themeConfig: {
		nav: [
			{ text: 'Inicio', link: '/' },
			{ text: 'Desplegar una app', link: '/04-desplegar-una-app' },
			{ text: 'Errores', link: '/07-errores-y-soluciones' }
		],

		sidebar: [
			{
				text: 'Empezar',
				items: [
					{ text: 'Inicio', link: '/' },
					{ text: '1. Qué es paas', link: '/01-que-es-paas' },
					{ text: '2. Instalación', link: '/02-instalacion' },
					{ text: '3. Primeros pasos', link: '/03-primeros-pasos' }
				]
			},
			{
				text: 'Usar la plataforma',
				items: [
					{ text: '4. Desplegar una aplicación', link: '/04-desplegar-una-app' },
					{ text: '5. Bases de datos, variables y rutas', link: '/05-bases-de-datos-variables-y-rutas' },
					{ text: '6. Recursos, vencimiento y auto-apagado', link: '/06-recursos-vencimiento-y-auto-apagado' }
				]
			},
			{
				text: 'Ayuda y referencia',
				items: [
					{ text: '7. Errores comunes', link: '/07-errores-y-soluciones' },
					{ text: '8. Cómo funciona por dentro', link: '/08-como-funciona-por-dentro' }
				]
			}
		],

		search: {
			provider: 'local',
			options: {
				translations: {
					button: { buttonText: 'Buscar', buttonAriaLabel: 'Buscar' },
					modal: {
						displayDetails: 'Mostrar detalles',
						resetButtonTitle: 'Borrar búsqueda',
						backButtonTitle: 'Cerrar',
						noResultsText: 'Sin resultados para',
						footer: { selectText: 'abrir', navigateText: 'moverse', closeText: 'cerrar' }
					}
				}
			}
		},

		// Textos de la interfaz en español.
		outline: { level: [2, 3], label: 'En esta página' },
		docFooter: { prev: 'Anterior', next: 'Siguiente' },
		lastUpdated: { text: 'Actualizado' },
		darkModeSwitchLabel: 'Apariencia',
		lightModeSwitchTitle: 'Cambiar a modo claro',
		darkModeSwitchTitle: 'Cambiar a modo oscuro',
		sidebarMenuLabel: 'Menú',
		returnToTopLabel: 'Volver arriba',
		notFound: {
			title: 'Página no encontrada',
			quote: 'Puede que el enlace esté roto o que la página se haya movido.',
			linkText: 'Volver al inicio'
		}
	}
});
