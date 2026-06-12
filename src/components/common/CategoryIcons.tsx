interface CategoryIconsProps {
  stats: {
    images: number;
    documents: number;
    videos: number;
    audio: number;
    other: number;
  };
}

export const CategoryIcons = ({ stats }: CategoryIconsProps) => {
  const categories = [
    {
      name: 'Documentos',
      count: stats.documents,
      icon: (
        <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
        </svg>
      ),
      color: 'bg-green-100 text-green-600'
    },
    {
      name: 'Imágenes',
      count: stats.images,
      icon: (
        <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
        </svg>
      ),
      color: 'bg-green-100 text-green-600'
    },
    {
      name: 'Videos',
      count: stats.videos,
      icon: (
        <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
        </svg>
      ),
      color: 'bg-red-100 text-red-600'
    },
    {
      name: 'Audio',
      count: stats.audio,
      icon: (
        <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19V6l12-3v13M9 19c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zm12-3c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zM9 10l12-3" />
        </svg>
      ),
      color: 'bg-yellow-100 text-yellow-600'
    }
  ];

  return (
    <div className="card mb-4 sm:mb-6">
      <h3 className="text-lg sm:text-xl font-bold text-stormy-dark-blue mb-3 sm:mb-4">Categorías</h3>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
        {categories.map((category, index) => (
          <div
            key={index}
            className={`${category.color} rounded-xl sm:rounded-2xl p-3 sm:p-4 text-center hover:scale-105 transition-transform duration-200 cursor-pointer`}
          >
            <div className="flex justify-center mb-1 sm:mb-2">
              <div className="w-6 h-6 sm:w-8 sm:h-8">
                {category.icon}
              </div>
            </div>
            <p className="text-xs font-semibold mb-1 truncate">{category.name}</p>
            <p className="text-base sm:text-lg font-bold">{category.count}</p>
          </div>
        ))}
      </div>
    </div>
  );
};

