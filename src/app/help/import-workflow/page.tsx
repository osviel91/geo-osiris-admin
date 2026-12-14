import Link from "next/link";

export const metadata = {
  title: "Guía del flujo de capas — Geo Hub Admin",
  description: "Cómo proponer, revisar, aprobar y publicar imports individuales o lotes en Geo Hub.",
};

export default function ImportWorkflowHelpPage() {
  return (
    <section lang="es" className="space-y-6">
      <div className="space-y-2">
        <Link className="text-sm text-blue-700 hover:underline" href="/approvals">
          ← Volver a aprobaciones
        </Link>
        <h1 className="text-2xl font-semibold">Guía: añadir una capa con un agente</h1>
        <p className="max-w-3xl text-sm text-gray-600">
          Una propuesta pasa por varias barreras deliberadas. Validar, aprobar, ejecutar y
          hacer visible son acciones distintas; ninguna debe darse por supuesta.
        </p>
      </div>

      <div className="rounded border-l-4 border-blue-600 bg-blue-50 p-4 text-sm">
        <h2 className="font-semibold">La diferencia clave</h2>
        <p className="mt-1">
          <strong>Aprobar</strong> autoriza una versión concreta (snapshot) de los datos.
          El publicador aislado debe
          <strong> ejecutarlo</strong> para guardar sus features. Después, para verlas en el
          mapa público, las features deben estar en estado <code>published</code> y la capa
          debe estar habilitada.
        </p>
      </div>

      <ol className="space-y-3">
        <li className="rounded border bg-white p-4">
          <h2 className="font-semibold">1. El agente prepara una propuesta</h2>
          <p className="mt-1 text-sm text-gray-700">
            El agente reúne datos y procedencia, propone la capa e importa un snapshot de
            filas. Debe informar de fuentes, fecha de consulta, cantidades, duplicados,
            conflictos y datos inciertos. En esta fase todavía no hay features nuevas
            comprometidas ni visibles.
          </p>
        </li>
        <li className="rounded border bg-white p-4">
          <h2 className="font-semibold">2. Se valida el snapshot</h2>
          <p className="mt-1 text-sm text-gray-700">
            La validación comprueba estructura, geometrías, campos requeridos y filas
            inválidas o sin resolver. El estado <code>validated</code> significa que el
            import pasó esos controles; no significa que se hayan escrito las features ni
            que los datos sean ciertos, actuales o completos.
          </p>
        </li>
        <li className="rounded border bg-white p-4">
          <h2 className="font-semibold">3. Una persona revisa y decide</h2>
          <p className="mt-1 text-sm text-gray-700">
            Revisa el origen, la cobertura, los ejemplos, los conflictos y el resultado
            solicitado: <code>draft</code> o <code>published</code>. Aprobar registra la
            decisión para ese snapshot (su huella/fingerprint), pero no escribe datos. Si
            el import cambia después, la aprobación puede quedar obsoleta (<code>stale</code>).
          </p>
        </li>
        <li className="rounded border bg-white p-4">
          <h2 className="font-semibold">4. El publicador ejecuta la aprobación</h2>
          <p className="mt-1 text-sm text-gray-700">
            El operador invoca explícitamente el publicador aislado para el import o lote
            aprobado. En esta instalación, aprobar no lo lanza automáticamente. Para un lote,
            el operador invoca una vez <code>publisher.py --batch &lt;batch_id&gt;</code>. El
            publicador vuelve a comprobar todos los snapshots y los guarda de forma atómica;
            si uno no coincide, no guarda ninguno.
          </p>
        </li>
        <li className="rounded border bg-white p-4">
          <h2 className="font-semibold">5. Se decide la visibilidad</h2>
          <p className="mt-1 text-sm text-gray-700">
            Para que la API del mapa sirva una feature se requieren ambas cosas: feature
            <code> published</code> y capa <code>enabled</code>. Un borrador no se muestra
            aunque habilites la capa; una feature publicada tampoco se muestra si la capa
            está deshabilitada. <code>Published</code> aquí significa publicado en Geo Hub,
            no que una estación de radio esté operativa en el aire.
          </p>
        </li>
      </ol>

      <div className="space-y-2 rounded border bg-white p-4">
        <h2 className="font-semibold">¿Hay que aprobar cada feature una por una?</h2>
        <p className="text-sm text-gray-700">
          No. La unidad normal es el import, no cada feature. Si una propuesta incluye varios
          imports relacionados, el agente puede solicitar una aprobación para un lote explícito:
          una sola decisión humana cubre todos los imports que aparecen en ese manifiesto y una
          sola invocación humana del publicador ejecuta el lote. El Admin muestra la capa, el
          archivo, los conteos y la huella de cada import antes de decidir.
        </p>
        <p className="text-sm text-gray-700">
          Cada lote admite hasta 20 imports y 10.000 filas en total, con una misma salida
          (<code>draft</code> o <code>published</code>). Si supera esos límites, se divide en
          lotes separados, cada uno con su propia revisión y decisión. Los imports deben
          enumerarse expresamente; el agente no debe agruparlos solo por fecha o tema. Si cambia
          un miembro después de solicitar el lote, este queda <code>stale</code> y debe crearse
          una solicitud nueva.
        </p>
        <p className="text-sm">
          <Link className="text-blue-700 hover:underline" href="/approvals/batches">
            Revisar lotes pendientes
          </Link>
        </p>
      </div>

      <div className="overflow-x-auto rounded border bg-white p-4">
        <h2 className="font-semibold">Cómo leer los estados</h2>
        <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
          <div>
            <dt className="font-medium"><code>pending</code></dt>
            <dd className="text-gray-600">Esperando decisión humana.</dd>
          </div>
          <div>
            <dt className="font-medium"><code>approved</code></dt>
            <dd className="text-gray-600">Aprobado; aún espera la ejecución del publicador.</dd>
          </div>
          <div>
            <dt className="font-medium"><code>executed</code></dt>
            <dd className="text-gray-600">
              El publicador procesó la solicitud. Comprueba el estado de salida y de la capa;
              no implica visibilidad.
            </dd>
          </div>
          <div>
            <dt className="font-medium"><code>committed</code></dt>
            <dd className="text-gray-600">Las features quedaron guardadas en Geo Hub.</dd>
          </div>
          <div>
            <dt className="font-medium"><code>draft</code></dt>
            <dd className="text-gray-600">Guardado para revisión, pero no servido en el mapa público.</dd>
          </div>
          <div>
            <dt className="font-medium"><code>enabled</code></dt>
            <dd className="text-gray-600">
              La capa está activa; por sí solo no publica features en borrador.
            </dd>
          </div>
          <div>
            <dt className="font-medium"><code>stale</code> / <code>failed</code></dt>
            <dd className="text-gray-600">
              Snapshot cambiado tras la aprobación / ejecución fallida; revisar antes de reintentar.
            </dd>
          </div>
        </dl>
      </div>

      <div className="space-y-3 rounded border bg-white p-4">
        <h2 className="font-semibold">Qué ocurrió con las propuestas de radio</h2>
        <p className="text-sm text-gray-700">
          Las siete solicitudes se aprobaron con salida <code>draft</code> y luego se
          ejecutaron: sus 288 features quedaron comprometidas como borradores y las siete
          capas siguen deshabilitadas. Por eso no aparecen en el mapa principal. La ejecución
          sí terminó; lo que falta para mostrarlas sería una decisión separada de publicar y
          habilitar, después de reconciliar y revisar los datos.
        </p>
      </div>

      <div className="space-y-3 rounded border bg-white p-4">
        <h2 className="font-semibold">Plantilla para pedir una capa</h2>
        <p className="text-sm text-gray-600">
          Completa los corchetes. Si no has verificado los datos, pide salida <code>draft</code>.
        </p>
        <pre className="overflow-x-auto rounded bg-gray-50 p-3 text-xs whitespace-pre-wrap">
          <code>{`Prepara una propuesta administrada para la capa [tema y zona].
Fuentes permitidas: [fuentes y enlaces]. Fecha/alcance: [detalle].
Incluye procedencia por fila, conteos, duplicados, conflictos, filas inválidas
 y cualquier incertidumbre; no inventes valores faltantes.
Solicita salida draft y deja la capa deshabilitada.
Si hay varios imports, enumera explícitamente sus IDs y solicita un lote con
request_import_batch_publication(import_ids, status). No agrupes por fecha.
No apruebes, ejecutes el publicador, publiques, habilites, reemplaces ni borres
capas o datos. Devuelve los IDs, fingerprints, conteos y las decisiones que debo
revisar; detente mientras la aprobación humana esté pendiente.`}</code>
        </pre>
        <p className="text-sm text-gray-700">
          Después: revisa el import y su fuente, decide aprobar o rechazar, espera la
          ejecución del publicador y verifica el estado final. Publicar o habilitar requiere
          una decisión explícita aparte.
        </p>
      </div>

      <div className="flex gap-4 text-sm">
        <Link className="text-blue-700 hover:underline" href="/approvals">
          Aprobaciones
        </Link>
        <Link className="text-blue-700 hover:underline" href="/approvals/batches">
          Aprobaciones por lote
        </Link>
        <Link className="text-blue-700 hover:underline" href="/layers">
          Capas
        </Link>
      </div>
    </section>
  );
}
